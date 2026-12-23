/**
 * GET /api/jobs/{job_id}/manifest — the secure handoff to the runner.
 *
 * The runner presents {jobId}.{exp}.{token}. We verify it, consume the job's
 * single-use manifest flag, and return everything needed to run the review:
 * which PR, a fresh installation token, BYOK LLM keys, and repo config.
 *
 * Verify eligibility and prepare the response before the atomic claim.
 * A transient lookup failure must leave the job available for a retry.
 */

import { mintInstallationToken } from "@/lib/github/app";
import { resolveLlmKeys } from "@/lib/byok";
import { MANIFEST_TTL_SECONDS, parseBearer, verifyJobToken } from "@/lib/jobs";
import { prisma } from "@/lib/db";
import { requirePublicJob } from "@/lib/job-policy";
import { PUBLIC_ONLY } from "@/lib/public-repository";

/** Keys the runner should use: stored (decrypted) first, beta env as fallback. */
async function resolveManifestKeys(installationId: string): Promise<{
  nvidia: string;
  openrouter: string;
}> {
  const { keys } = await resolveLlmKeys(installationId);
  return {
    nvidia: keys.nvidia ?? "",
    openrouter: keys.openrouter ?? "",
  };
}

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/jobs/[job_id]/manifest">,
): Promise<Response> {
  const { job_id: jobId } = await ctx.params;
  const bearer = parseBearer(request.headers.get("authorization"));
  if (!bearer || bearer.jobId !== jobId || !verifyJobToken(jobId, bearer.exp, bearer.token)) {
    return Response.json({ error: "invalid job token" }, { status: 401 });
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { installation: true },
  });
  if (!job?.installation || !job.repoFullName || !job.prNumber) {
    return Response.json({ error: "job is missing review details" }, { status: 409 });
  }
  if (job.manifestConsumed || job.status !== "dispatched") {
    return Response.json({ error: "job is unavailable" }, { status: 409 });
  }
  if (job.installation.suspended) {
    return blockJob(jobId, "installation suspended");
  }
  try {
    await requirePublicJob(jobId);
  } catch {
    return Response.json({ error: PUBLIC_ONLY }, { status: 403 });
  }

  // Repo config lives on the Repo row keyed by (installation, full name).
  const repo = await prisma.repo.findFirst({
    where: { installationId: job.installation.id, fullName: job.repoFullName },
  });
  const name = job.repoFullName.split("/")[1];
  if (!name || !repo?.enabled) {
    return blockJob(jobId, "repository paused or unavailable");
  }
  const [priorFindings, llmKeys] = await Promise.all([
    latestFindings(repo.id, job.prNumber),
    resolveManifestKeys(job.installation.id),
  ]);
  const { token: installationToken, expiresAt } = await mintInstallationToken(
    job.installation.appInstallationId,
    {
      repositories: [name],
      permissions: { contents: "read", pull_requests: "write", issues: "write" },
    },
  );

  // Single-use: all fallible lookups and token minting happen before this
  // conditional update. If GitHub is temporarily unavailable, the job stays
  // dispatched and the sweeper can retry it instead of finding a fake running
  // job that can never be claimed again.
  const consumed = await prisma.job.updateMany({
    where: {
      id: jobId,
      manifestConsumed: false,
      status: "dispatched",
      installation: {
        id: job.installation.id,
        suspended: false,
        repos: { some: { id: repo.id, enabled: true } },
      },
    },
    data: { manifestConsumed: true, status: "running" },
  });
  if (consumed.count === 0) {
    return Response.json({ error: "manifest already consumed" }, { status: 409 });
  }

  return Response.json({
    repo: job.repoFullName,
    pr_number: job.prNumber,
    head_sha: job.headSha,
    goal: (job.goal ?? "").replace(/[\r\n]+/g, " ").trim(), // env-safe single line
    mode: job.mode, // review | ask | diagram
    question: (job.question ?? "").replace(/[\r\n]+/g, " ").trim(),
    prior_findings: priorFindings,
    installation_id: job.installation.appInstallationId,
    installation_token: installationToken,
    installation_token_expires_at: expiresAt.toISOString(),
    llm_keys: llmKeys,
    config: {
      focus: repo?.focus ?? "correctness, security, maintainability",
      strictness: repo?.strictness ?? "balanced",
      ignore_paths: repo?.ignorePaths ?? [],
      deny_extra: repo?.denyExtra ?? [],
      custom_instructions: repo?.customInstructions ?? "",
      max_diff_lines_per_file: null,
    },
    manifest_ttl_seconds: MANIFEST_TTL_SECONDS,
  });
}

/** Access was revoked after dispatch. Stop retries without overwriting a racing claim. */
async function blockJob(jobId: string, error: string): Promise<Response> {
  await prisma.$transaction(async (tx) => {
    const stopped = await tx.job.updateMany({
      where: { id: jobId, status: "dispatched", manifestConsumed: false },
      data: { status: "failed", error },
    });
    if (stopped.count) {
      await tx.review.updateMany({
        where: { jobId },
        data: { status: "failed", error, finishedAt: new Date() },
      });
    }
  });
  return Response.json({ error }, { status: 409 });
}

/** Latest successful review's findings — the context ask/diagram build on. */
async function latestFindings(repoId: string, prNumber: number): Promise<unknown[]> {
  const review = await prisma.review.findFirst({
    where: {
      mode: "review",
      status: { in: ["success", "partial"] },
      pr: { repoId, number: prNumber },
    },
    orderBy: { createdAt: "desc" },
    select: { findings: true },
  });
  return Array.isArray(review?.findings) ? (review.findings as unknown[]) : [];
}
