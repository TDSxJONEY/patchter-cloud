/**
 * Webhook event processing: verified delivery -> durable job.
 *
 * pull_request (opened/synchronize/reopened) is the only event that creates
 * work in v0.1: installation/repo/PR rows are upserted, a job row is created
 * (uniqueness on deliveryId makes GitHub redeliveries no-ops), a queued review
 * is linked to it, and the runner workflow is dispatched. Dispatch failures are
 * deliberately swallowed into the job row — the sweeper retries them, and the
 * webhook still acks fast.
 */

import { prisma } from "./db";
import { dispatchEnabled, dispatchReviewJob } from "./jobs";
import { resolveLlmKeys } from "./byok";
import { checkDailyQuota } from "./quota";

type Payload = Record<string, unknown>;

const REVIEWABLE_ACTIONS = new Set(["opened", "synchronize", "reopened"]);

export async function processWebhookEvent(
  event: string,
  payload: Payload,
  deliveryId: string,
): Promise<{ handled: boolean; detail: string }> {
  if (event === "pull_request") {
    return handlePullRequest(event, payload, deliveryId);
  }
  if (event === "installation" || event === "installation_repositories") {
    // Phase 3 syncs these; for now the intake row is created on demand from
    // pull_request events (installation upsert below), so they are no-ops here.
    return { handled: false, detail: `${event} ignored until Phase 3` };
  }
  return { handled: false, detail: `${event} not handled in v0.1` };
}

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

  // Pre-dispatch guardrails: quota first (money), then keys (feasibility).
  const quota = await checkDailyQuota(installation.id, repo.dailyCap);
  const keys = repo.enabled ? await resolveLlmKeys(installation.id) : { source: "none" as const };
  const blockReason = !repo.enabled
    ? "repository is paused"
    : !quota.allowed
      ? `daily quota exceeded (${quota.used}/${quota.cap})`
      : keys.source === "none"
        ? "no LLM key configured for this installation"
        : null;

  const review = await prisma.review.create({
    data: {
      prId: pullRequest.id,
      status: blockReason ? "failed" : "queued",
      summary: blockReason ? `Review blocked: ${blockReason}` : undefined,
      error: blockReason ?? undefined,
    },
  });
  await prisma.review.update({ where: { id: review.id }, data: { jobId } });

  if (blockReason) {
    await prisma.job.update({
      where: { id: jobId },
      data: { status: "failed", error: blockReason },
    });
    return { handled: true, detail: `job ${jobId} blocked: ${blockReason}` };
  }

  // Dispatch is best-effort: a failure leaves the job queued for the sweeper.
  if (dispatchEnabled()) {
    try {
      await dispatchReviewJob({ jobId, installationId });
      await prisma.job.update({ where: { id: jobId }, data: { status: "dispatched" } });
      // Count the ATTEMPT against the daily quota here, not at callback: a
      // failing review (bad key, engine crash) must not be a free retry —
      // money is spent on the attempt, whether or not it succeeds.
      await prisma.usageEvent.upsert({
        where: { installationId_date: { installationId: installation.id, date: new Date(new Date().toISOString().slice(0, 10)) } },
        create: { installationId: installation.id, date: new Date(new Date().toISOString().slice(0, 10)), reviews: 1 },
        update: { reviews: { increment: 1 } },
      });
      return { handled: true, detail: `job ${jobId} dispatched for ${repoFullName}#${prNumber}` };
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