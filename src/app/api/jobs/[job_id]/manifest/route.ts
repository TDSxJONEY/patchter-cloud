/**
 * GET /api/jobs/{job_id}/manifest — the secure handoff to the runner.
 *
 * The runner presents {jobId}.{exp}.{token}. We verify it, consume the job's
 * single-use manifest flag, and return everything needed to run the review:
 * which PR, a fresh installation token, BYOK LLM keys, and repo config.
 *
 * Order matters: token check -> single-use consumption (conditional update,
 * so two racing fetches can't both win) -> mint token -> respond.
 */

import { mintInstallationToken } from "@/lib/github/app";
import { resolveLlmKeys } from "@/lib/byok";
import { MANIFEST_TTL_SECONDS, parseBearer, verifyJobToken } from "@/lib/jobs";
import { prisma } from "@/lib/db";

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

  // Repo config lives on the Repo row keyed by (installation, full name).
  const repo = await prisma.repo.findFirst({
    where: { installationId: job.installation.id, fullName: job.repoFullName },
  });
  if (!repo) {
    await prisma.job.update({
      where: { id: jobId },
      data: { status: "failed", error: "repository configuration not found" },
    });
    return Response.json({ error: "repository configuration not found" }, { status: 409 });
  }

  // Mint with the GITHUB installation id (on the relation), not the internal id.
  const { token: installationToken, expiresAt } = await mintInstallationToken(
    job.installation.appInstallationId,
  );

  // Single-use: all fallible lookups and token minting happen before this
  // conditional update. If GitHub is temporarily unavailable, the job stays
  // dispatched and the sweeper can retry it instead of finding a fake running
  // job that can never be claimed again.
  const consumed = await prisma.job.updateMany({
    where: { id: jobId, manifestConsumed: false, status: "dispatched" },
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
    prior_findings: await latestFindings(job.repoFullName, job.prNumber),
    installation_id: job.installation.appInstallationId,
    installation_token: installationToken,
    installation_token_expires_at: expiresAt.toISOString(),
    llm_keys: await resolveManifestKeys(job.installation.id),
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

/** Latest successful review's findings — the context ask/diagram build on. */
async function latestFindings(
  repoFullName: string | null,
  prNumber: number | null,
): Promise<unknown[]> {
  if (!repoFullName || !prNumber) return [];
  const review = await prisma.review.findFirst({
    where: {
      mode: "review",
      status: { in: ["success", "partial"] },
      pr: { repo: { fullName: repoFullName }, number: prNumber },
    },
    orderBy: { createdAt: "desc" },
    select: { findings: true },
  });
  return Array.isArray(review?.findings) ? (review.findings as unknown[]) : [];
}
