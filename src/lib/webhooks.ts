/**
 * Webhook event processing: verified delivery -> durable job.
 *
 * pull_request (opened/synchronize/reopened) creates auto-review jobs;
 * issue_comment created on PR threads routes @patchter commands (question /
 * diagram / review); installation(_repositories) keeps the repo table in sync
 * with GitHub App settings. The job row's deliveryId uniqueness makes GitHub
 * redeliveries no-ops; dispatch failures are swallowed into the row — the
 * sweeper retries them and the webhook still acks fast.
 */

import { prisma } from "./db";
import { dispatchEnabled, dispatchReviewJob } from "./jobs";
import { resolveLlmKeys } from "./byok";
import { checkDailyQuota, effectiveDailyCap, reserveDailyQuota } from "./quota";
import { isPublicRepository, PUBLIC_ONLY, requirePublicRepository } from "./public-repository";

type Payload = Record<string, unknown>;

const REVIEWABLE_ACTIONS = new Set(["opened", "synchronize", "reopened"]);
const APP_BOT_LOGIN = "patchter-review[bot]"; // our own comments must never retrigger us
const COMMAND_PREFIX = "@patchter";

export type RespondMode = "review" | "ask" | "diagram";

export async function processWebhookEvent(
  event: string,
  payload: Payload,
  deliveryId: string,
): Promise<{ handled: boolean; detail: string }> {
  if (["pull_request", "issue_comment", "repository"].includes(event)) {
    const repo = payload.repository as Payload | undefined;
    const installation = payload.installation as Payload | undefined;
    const fullName = typeof repo?.full_name === "string" ? repo.full_name : "";
    const appInstallationId = String(installation?.id ?? "");
    try {
      if (!isPublicRepository(repo) || !fullName || !appInstallationId) throw new Error();
      await requirePublicRepository(appInstallationId, fullName);
    } catch {
      if (fullName && appInstallationId) {
        await prisma.repo.updateMany({
          where: { fullName, installation: { appInstallationId } }, data: { enabled: false },
        });
        const jobs = await prisma.job.findMany({
          where: { repoFullName: fullName, installation: { appInstallationId },
            status: { in: ["queued", "dispatched", "running"] } }, select: { id: true },
        });
        await prisma.$transaction([
          prisma.job.updateMany({ where: { id: { in: jobs.map(j => j.id) },
            status: { in: ["queued", "dispatched", "running"] } },
            data: { status: "failed", error: PUBLIC_ONLY } }),
          prisma.review.updateMany({ where: { jobId: { in: jobs.map(j => j.id) },
            status: { in: ["queued", "running"] } },
            data: { status: "failed", error: PUBLIC_ONLY, finishedAt: new Date() } }),
        ]);
      }
      return { handled: true, detail: PUBLIC_ONLY };
    }
    if (event === "repository") return { handled: true, detail: "public repository verified" };
  }
  if (event === "pull_request") {
    return handlePullRequest(event, payload, deliveryId);
  }
  if (event === "issue_comment") {
    return handleIssueComment(payload, deliveryId);
  }
  if (event === "installation_repositories" || event === "installation") {
    return handleInstallationSync(event, payload);
  }
  return { handled: false, detail: `${event} not handled` };
}

// ---------------------------------------------------------------- pull_request

async function handlePullRequest(
  event: string,
  payload: Payload,
  deliveryId: string,
): Promise<{ handled: boolean; detail: string }> {
  if (!REVIEWABLE_ACTIONS.has(String(payload.action))) {
    return { handled: false, detail: `action ${String(payload.action)} ignored` };
  }
  const installationId = String((payload.installation as Payload | undefined)?.id ?? "");
  const repoFullName = (payload.repository as Payload | undefined)?.full_name as
    | string
    | undefined;
  const pr = payload.pull_request as Payload | undefined;
  if (!installationId || !repoFullName || !pr) {
    return { handled: false, detail: "payload missing installation/repository/pull_request" };
  }
  const prNumber = Number(pr.number);
  const head = pr.head as Payload | undefined;
  const headSha = String(head?.sha ?? "");

  // Installation first: Job.installationId is the INTERNAL Installation.id
  // (the GitHub app installation id lives on the relation for token minting).
  const installation = await prisma.installation.upsert({
    where: { appInstallationId: installationId },
    create: { appInstallationId: installationId, accountLogin: accountLogin(payload) },
    update: {},
  });

  // The job row is the idempotency gate: a replayed delivery collides here.
  // Goal is empty for pull_request events — the engine's default goal
  // ("correctness, security, maintainability") beats a PR title (learned live:
  // a title-as-goal produced 7 findings vs 10-12 with the default).
  let jobId: string;
  try {
    const job = await prisma.job.create({
      data: {
        deliveryId,
        event,
        repoFullName,
        prNumber,
        headSha,
        installationId: installation.id,
      },
    });
    jobId = job.id;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { handled: true, detail: `duplicate delivery ${deliveryId} ignored` };
    }
    throw error;
  }

  const repo = await prisma.repo.upsert({
    where: { installationId_fullName: { installationId: installation.id, fullName: repoFullName } },
    create: { installationId: installation.id, fullName: repoFullName },
    update: {},
  });
  const pullRequest = await prisma.pullRequest.upsert({
    where: { repoId_number: { repoId: repo.id, number: prNumber } },
    create: { repoId: repo.id, number: prNumber, headSha, title: String(pr.title ?? "") },
    update: { headSha, state: "open" },
  });

  const review = await prisma.review.create({
    data: {
      prId: pullRequest.id,
      trigger: "pr",
      mode: "review",
    },
  });
  await prisma.review.update({ where: { id: review.id }, data: { jobId } });

  return dispatchOrBlock({
    jobId,
    installationId: installation.id,
    installationSuspended: installation.suspended,
    repo,
    review,
  });
}

// --------------------------------------------------------------- issue_comment

/** Parse a comment body into a command: ask (default when text follows),
 *  diagram, or review. Returns null when the comment isn't for us. */
export function parsePatchterCommand(
  body: string,
): { mode: "ask" | "diagram" | "review"; question: string } | null {
  const text = body.trim();
  if (!text.toLowerCase().startsWith(COMMAND_PREFIX)) return null;
  const rest = text.slice(COMMAND_PREFIX.length).trim();
  if (!rest) return { mode: "review", question: "" };
  const [first] = rest.split(/\s+/);
  const lowered = first.toLowerCase();
  if (lowered === "diagram") return { mode: "diagram", question: "" };
  if (lowered === "review") return { mode: "review", question: "" };
  return { mode: "ask", question: rest };
}

async function handleIssueComment(
  payload: Payload,
  deliveryId: string,
): Promise<{ handled: boolean; detail: string }> {
  if (String(payload.action) !== "created") {
    return { handled: false, detail: `comment action ${String(payload.action)} ignored` };
  }
  const issue = payload.issue as Payload | undefined;
  if (!issue?.pull_request) {
    return { handled: false, detail: "comment is not on a PR thread" };
  }
  const comment = payload.comment as Payload | undefined;
  const author = (comment?.user as Payload | undefined)?.login;
  if (author === APP_BOT_LOGIN || String(author).endsWith("[bot]")) {
    return { handled: true, detail: "ignored comment from a bot (self-loop guard)" };
  }
  const command = parsePatchterCommand(String(comment?.body ?? ""));
  if (!command) {
    return { handled: false, detail: "comment is not a @patchter command" };
  }

  const installationId = String((payload.installation as Payload | undefined)?.id ?? "");
  const repoFullName = (payload.repository as Payload | undefined)?.full_name as
    | string
    | undefined;
  const prNumber = Number(issue.number);
  if (!installationId || !repoFullName || !prNumber) {
    return { handled: false, detail: "payload missing installation/repository/number" };
  }
  const repo = (payload.repository as Payload | undefined) ?? {};
  const headSha = String((repo.head as Payload | undefined)?.sha ?? "");

  const installation = await prisma.installation.upsert({
    where: { appInstallationId: installationId },
    create: { appInstallationId: installationId, accountLogin: accountLogin(payload) },
    update: {},
  });

  let jobId: string;
  try {
    const job = await prisma.job.create({
      data: {
        deliveryId,
        event: "issue_comment",
        mode: command.mode,
        question: command.question || null,
        repoFullName,
        prNumber,
        headSha,
        installationId: installation.id,
      },
    });
    jobId = job.id;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { handled: true, detail: `duplicate delivery ${deliveryId} ignored` };
    }
    throw error;
  }

  const repoRow = await prisma.repo.upsert({
    where: { installationId_fullName: { installationId: installation.id, fullName: repoFullName } },
    create: { installationId: installation.id, fullName: repoFullName },
    update: {},
  });
  let pullRequest = await prisma.pullRequest.findUnique({
    where: { repoId_number: { repoId: repoRow.id, number: prNumber } },
  });
  if (!pullRequest) {
    pullRequest = await prisma.pullRequest.create({
      data: {
        repoId: repoRow.id,
        number: prNumber,
        headSha,
        title: String(issue.title ?? ""),
      },
    });
  }

  // @patchter review is an explicit user request: it bypasses the paused flag
  // (and reports quota), because the human asked. ask/diagram also bypass
  // "paused" but still respect the daily quota.
  if (command.mode === "review" && !repoRow.enabled) {
    await prisma.repo.update({
      where: { id: repoRow.id },
      data: { enabled: true },
    });
  }

  const review = await prisma.review.create({
    data: {
      prId: pullRequest.id,
      trigger: "comment",
      mode: command.mode,
      status: "queued",
      summary:
        command.mode === "ask"
          ? `Q: ${command.question}`
          : command.mode === "diagram"
            ? "Diagram request"
            : "Re-review requested via @patchter",
    },
  });
  await prisma.review.update({ where: { id: review.id }, data: { jobId } });

  return dispatchOrBlock({
    jobId,
    installationId: installation.id,
    installationSuspended: installation.suspended,
    repo: repoRow,
    review,
  });
}

// ----------------------------------------------------- installation sync events

async function handleInstallationSync(
  event: string,
  payload: Payload,
): Promise<{ handled: boolean; detail: string }> {
  if (event === "installation") {
    const action = String(payload.action);
    const installation = payload.installation as Payload | undefined;
    const appInstallationId = String(installation?.id ?? "");
    if (!appInstallationId) {
      return { handled: false, detail: "installation payload missing id" };
    }
    if (action === "suspend") {
      await prisma.installation.updateMany({
        where: { appInstallationId },
        data: { suspended: true },
      });
      await prisma.repo.updateMany({
        where: { installation: { appInstallationId } },
        data: { enabled: false },
      });
      return { handled: true, detail: `installation ${appInstallationId} suspended` };
    }
    if (action === "unsuspend") {
      await prisma.installation.updateMany({
        where: { appInstallationId },
        data: { suspended: false },
      });
      return { handled: true, detail: `installation ${appInstallationId} unsuspended` };
    }
    if (action === "deleted") {
      await prisma.installation.updateMany({
        where: { appInstallationId },
        data: { suspended: true },
      });
      await prisma.repo.updateMany({
        where: { installation: { appInstallationId } },
        data: { enabled: false },
      });
      return { handled: true, detail: `installation ${appInstallationId} deleted` };
    }
    if (action === "created") {
      await prisma.installation.upsert({
        where: { appInstallationId },
        create: { appInstallationId, accountLogin: accountLogin(payload) },
        update: { accountLogin: accountLogin(payload), suspended: false },
      });
      return { handled: true, detail: `installation ${appInstallationId} created` };
    }
    return { handled: true, detail: `installation action ${action} noted` };
  }

  // installation_repositories: repos_added / repos_removed arrays.
  const action = String(payload.action);
  const installation = payload.installation as Payload | undefined;
  const appInstallationId = String(installation?.id ?? "");
  if (!appInstallationId) {
    return { handled: false, detail: "payload missing installation id" };
  }
  const row = await prisma.installation.upsert({
    where: { appInstallationId },
    create: { appInstallationId, accountLogin: accountLogin(payload) },
    update: {},
  });

  if (action === "added") {
    const repos = (payload.repositories_added as Payload[] | undefined) ?? [];
    for (const repo of repos) {
      const fullName = String(repo.full_name ?? repo.fullName ?? "");
      if (!fullName) continue;
      if (!isPublicRepository(repo)) {
        await prisma.repo.updateMany({
          where: { installationId: row.id, fullName }, data: { enabled: false },
        });
        continue;
      }
      try {
        await requirePublicRepository(appInstallationId, fullName);
      } catch {
        await prisma.repo.updateMany({
          where: { installationId: row.id, fullName }, data: { enabled: false },
        });
        continue;
      }
      await prisma.repo.upsert({
        where: { installationId_fullName: { installationId: row.id, fullName } },
        create: { installationId: row.id, fullName },
        update: {},
      });
    }
    return { handled: true, detail: `${repos.length} repos added` };
  }
  if (action === "removed") {
    const repos = (payload.repositories_removed as Payload[] | undefined) ?? [];
    for (const repo of repos) {
      const fullName = String(repo.full_name ?? repo.fullName ?? "");
      if (!fullName) continue;
      await prisma.repo.updateMany({
        where: { installationId: row.id, fullName },
        data: { enabled: false },
      });
    }
    return { handled: true, detail: `${repos.length} repos removed` };
  }
  return { handled: true, detail: `installation_repositories action ${action} noted` };
}

// ------------------------------------------------------------------- dispatch

async function dispatchOrBlock(params: {
  jobId: string;
  installationId: string;
  installationSuspended: boolean;
  repo: { id: string; enabled: boolean; dailyCap: number };
  review: { id: string };
}): Promise<{ handled: boolean; detail: string }> {
  const { jobId, installationId, installationSuspended, repo, review } = params;
  // Keys first, because the KEY SOURCE IS THE TIER: a stored LlmKey (BYOK)
  // unlocks the repo's own daily cap, while the beta-env fallback is the free
  // hosted tier — still dispatch-capable, so it never blocks, it only pins the
  // flat 10/installation/day. Resolving keys is a cheap indexed read, so doing
  // it before the quota aggregate costs nothing and keeps the cap honest.
  const keys = repo.enabled ? await resolveLlmKeys(installationId) : { source: "none" as const };
  const byok = keys.source === "byok";
  const cap = effectiveDailyCap(byok, repo.dailyCap);
  const quota =
    !repo.enabled || keys.source === "none"
      ? await checkDailyQuota(installationId, cap)
      : await reserveDailyQuota(installationId, cap);
  const quotaReason =
    `daily ${byok ? "" : "free-tier "}limit reached ` +
    `(${quota.used}/${quota.cap} reviews on ${byok ? "your own keys" : "hosted keys"}) — ` +
    `${byok ? "raise the daily cap in repository rules" : "add your own key in Settings for higher limits"}`;
  const blockReason = installationSuspended
    ? "GitHub App installation is suspended or deleted"
    : !repo.enabled
    ? "repository is paused"
    : !quota.allowed
      ? quotaReason
      : keys.source === "none"
        ? "no LLM key available for this installation — add your own key in Settings, or retry when hosted keys return"
        : null;

  if (blockReason) {
    await prisma.review.update({
      where: { id: review.id },
      data: { status: "failed", summary: `Blocked: ${blockReason}`, error: blockReason },
    });
    await prisma.job.update({ where: { id: jobId }, data: { status: "failed", error: blockReason } });
    return { handled: true, detail: `job ${jobId} blocked: ${blockReason}` };
  }

  if (dispatchEnabled()) {
    try {
      await dispatchReviewJob({ jobId });
      await prisma.job.update({ where: { id: jobId }, data: { status: "dispatched" } });
      // The slot was reserved before dispatch, so failed attempts still count.
      return { handled: true, detail: `job ${jobId} dispatched` };
    } catch (error) {
      await prisma.job.update({
        where: { id: jobId },
        data: { error: String(error).slice(0, 500) },
      });
      return { handled: true, detail: `job ${jobId} queued; dispatch failed: ${String(error)}` };
    }
  }
  return { handled: true, detail: `job ${jobId} queued (dispatch disabled)` };
}

// -------------------------------------------------------------------- helpers

function accountLogin(payload: Payload): string {
  const installation = payload.installation as Payload | undefined;
  const account = installation?.account as Payload | undefined;
  return String(account?.login ?? "unknown");
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}
