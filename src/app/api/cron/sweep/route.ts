/**
 * GET /api/cron/sweep — stale job recovery, driven by an Actions cron.
 *
 * A jobs table needs no queue library in serverless — but it DOES need a
 * sweeper for jobs stuck in `queued` (dispatch failed, e.g. a transient API
 * error) or `dispatched` (runner never picked it up). The cron in the runner
 * repo calls this with the shared runner secret.
 */

import { prisma } from "@/lib/db";
import { dispatchEnabled, dispatchReviewJob, verifyRunnerSecret } from "@/lib/jobs";

const STALE_AFTER_MS = 3 * 60 * 1000; // 3 minutes
const MAX_ATTEMPTS = 5;
const BATCH = 20;

export async function GET(request: Request): Promise<Response> {
  const authorization = request.headers.get("authorization") ?? "";
  const provided = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!verifyRunnerSecret(provided)) {
    return Response.json({ error: "invalid runner secret" }, { status: 401 });
  }

  const staleBefore = new Date(Date.now() - STALE_AFTER_MS);
  const stuck = await prisma.job.findMany({
    where: {
      status: { in: ["queued", "dispatched"] },
      updatedAt: { lt: staleBefore },
      attempts: { lt: MAX_ATTEMPTS },
    },
    take: BATCH,
    orderBy: { updatedAt: "asc" },
    include: { installation: true },
  });

  const results: Array<{ jobId: string; outcome: string }> = [];
  for (const job of stuck) {
    if (!job.installation) {
      results.push({ jobId: job.id, outcome: "skipped: no installation" });
      continue;
    }
    try {
      if (!dispatchEnabled()) {
        results.push({ jobId: job.id, outcome: "dispatch disabled" });
        continue;
      }
      await dispatchReviewJob({ jobId: job.id });
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "dispatched", attempts: { increment: 1 }, error: null },
      });
      results.push({ jobId: job.id, outcome: "re-dispatched" });
    } catch (error) {
      await prisma.job.update({
        where: { id: job.id },
        data: { attempts: { increment: 1 }, error: String(error).slice(0, 500) },
      });
      results.push({ jobId: job.id, outcome: `dispatch failed: ${String(error).slice(0, 80)}` });
    }
  }

  return Response.json({ swept: results.length, results });
}

// The runner's scheduled workflow uses POST; keep GET for manual probes and
// make both methods share the same authenticated implementation.
export const POST = GET;
