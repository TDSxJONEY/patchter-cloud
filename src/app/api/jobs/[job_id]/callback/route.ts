/**
 * POST /api/jobs/{job_id}/callback — the runner reports results.
 *
 * Same HMAC capability scheme as the manifest (runner -> app direction).
 * Idempotency matters here: a runner retry must not double-count usage. The
 * transition running -> completed is guarded, so a second callback for an
 * already-completed job is a no-op with 200.
 */

import { prisma } from "@/lib/db";
import { requirePublicJob } from "@/lib/job-policy";
import { PUBLIC_ONLY } from "@/lib/public-repository";
import { parseBearer, verifyJobToken } from "@/lib/jobs";

type CallbackBody = {
  status?: "success" | "partial" | "failed";
  summary?: string;
  detail?: string;
  mode?: "review" | "ask" | "diagram";
  question?: string;
  findings?: unknown;
  trace?: unknown;
  provider?: string;
  llm_calls?: number;
  tokens?: number;
  error?: string;
  comment_action?: "created" | "updated";
  comment_id?: number;
};

const MAX_CALLBACK_BYTES = 2_000_000;
const MAX_CALLBACK_TEXT = 20_000;

function today(): Date {
  return new Date(new Date().toISOString().slice(0, 10));
}

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/jobs/[job_id]/callback">,
): Promise<Response> {
  const { job_id: jobId } = await ctx.params;
  const bearer = parseBearer(request.headers.get("authorization"));
  if (!bearer || bearer.jobId !== jobId || !verifyJobToken(jobId, bearer.exp, bearer.token)) {
    return Response.json({ error: "invalid job token" }, { status: 401 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_CALLBACK_BYTES) {
    return Response.json({ error: "callback payload too large" }, { status: 413 });
  }

  let body: CallbackBody;
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json({ error: "callback body must be an object" }, { status: 400 });
    }
    body = parsed as CallbackBody;
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (
    (body.summary !== undefined && typeof body.summary !== "string") ||
    (body.detail !== undefined && typeof body.detail !== "string") ||
    (body.error !== undefined && typeof body.error !== "string") ||
    (body.provider !== undefined && typeof body.provider !== "string")
  ) {
    return Response.json({ error: "callback text fields must be strings" }, { status: 400 });
  }
  if (
    (body.summary?.length ?? 0) > MAX_CALLBACK_TEXT ||
    (body.detail?.length ?? 0) > MAX_CALLBACK_TEXT ||
    (body.error?.length ?? 0) > MAX_CALLBACK_TEXT ||
    (body.provider?.length ?? 0) > 256
  ) {
    return Response.json({ error: "callback text field too large" }, { status: 413 });
  }
  const status = body.status ?? "failed";
  if (!["success", "partial", "failed"].includes(status)) {
    return Response.json({ error: `unknown status ${status}` }, { status: 400 });
  }

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return Response.json({ error: "job not found" }, { status: 404 });
  if (job.status === "completed" || job.status === "failed") {
    return Response.json({ ok: true, deduped: true }); // retry after success: no double counting
  }
  try {
    await requirePublicJob(jobId);
  } catch {
    return Response.json({ error: PUBLIC_ONLY }, { status: 403 });
  }

  const reviewStatus = status === "partial" ? "partial" : status;

  await prisma.$transaction([
    prisma.job.update({
      where: { id: jobId },
      data: {
        status: status === "failed" ? "failed" : "completed",
        error: body.error ?? null,
      },
    }),
    prisma.review.updateMany({
      where: { jobId },
      data: {
        status: reviewStatus,
        // ask/diagram runs persist their REPLY text as the summary (the engine
        // sends it as both summary and detail); review runs send the summary.
        summary: body.summary ?? body.detail ?? null,
        findings: (body.findings ?? undefined) as object | undefined,
        trace: (body.trace ?? undefined) as object | undefined,
        provider: body.provider ?? null,
        llmCalls: body.llm_calls ?? 0,
        tokens: body.tokens ?? 0,
        error: body.error ?? null,
        startedAt: job.updatedAt,
        finishedAt: new Date(),
      },
    }),
  ]);

  // Token usage only. The REVIEW count was already incremented at dispatch
  // time (attempts cost money whether they succeed or not), so a callback
  // retry or a failed run can never double-count or dodge the quota.
  if (job.installationId) {
    await prisma.usageEvent.upsert({
      where: { installationId_date: { installationId: job.installationId, date: today() } },
      create: {
        installationId: job.installationId,
        date: today(),
        reviews: 0,
        tokens: body.tokens ?? 0,
      },
      update: { tokens: { increment: body.tokens ?? 0 } },
    });
  }

  return Response.json({ ok: true });
}
