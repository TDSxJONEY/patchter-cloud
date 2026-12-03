/**
 * Job security + dispatch.
 *
 * The runner authenticates with a per-job HMAC capability token:
 *   token = base64url(HMAC-SHA256(APP_RUNNER_SECRET, "{jobId}.{exp}"))
 * presented as Authorization: Bearer {jobId}.{exp}.{token}. Scoping one job to
 * a 10-minute, single-use credential means a leaked token exposes exactly one
 * review — versus a shared bearer, which would expose every customer's BYOK
 * keys and a live installation token.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { optionalEnv, requireEnv } from "./env";
import { githubApi, mintInstallationToken } from "./github/app";

export const MANIFEST_TTL_SECONDS = 600;

/** Sign a manifest (or callback) capability for one job. */
export function signJobToken(jobId: string, expiresAtEpochSeconds: number): string {
  const secret = requireEnv("APP_RUNNER_SECRET");
  return createHmac("sha256", secret)
    .update(`${jobId}.${expiresAtEpochSeconds}`)
    .digest("base64url");
}

/** Verify a presented credential: same job, unexpired, exact token. */
export function verifyJobToken(
  jobId: string,
  expiresAtEpochSeconds: string,
  token: string,
): boolean {
  const exp = Number(expiresAtEpochSeconds);
  if (!Number.isFinite(exp) || Date.now() / 1000 > exp) return false;
  const expected = Buffer.from(signJobToken(jobId, exp));
  const provided = Buffer.from(token);
  if (provided.length !== expected.length) return false; // timingSafeEqual throws on mismatch
  return timingSafeEqual(provided, expected);
}

/** Parse a Bearer credential: {jobId}.{exp}.{token}. */
export function parseBearer(authorization: string | null): {
  jobId: string;
  exp: string;
  token: string;
} | null {
  if (!authorization) return null;
  const [scheme, credentials] = authorization.split(" ");
  if (scheme !== "Bearer") return null;
  const [jobId, exp, token] = (credentials ?? "").split(".");
  if (!jobId || !exp || !token) return null;
  return { jobId, exp, token };
}

/** Constant-time comparison for the shared runner secret (cron sweeper auth). */
export function verifyRunnerSecret(provided: string): boolean {
  const expected = Buffer.from(requireEnv("APP_RUNNER_SECRET"));
  const actual = Buffer.from(provided);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/** Kick a workflow_dispatch run in the runner repo for this job. */
export async function dispatchReviewJob(params: {
  jobId: string;
  installationId: string;
}): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + MANIFEST_TTL_SECONDS;
  const token = signJobToken(params.jobId, exp);
  const repo = requireEnv("RUNNER_REPO");
  const workflow = requireEnv("RUNNER_WORKFLOW");
  const { token: installationToken } = await mintInstallationToken(params.installationId);
  await githubApi(
    installationToken,
    `/repos/${repo}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      body: JSON.stringify({
        ref: "main",
        inputs: { job_id: params.jobId, exp: String(exp), token },
      }),
      headers: { "Content-Type": "application/json" },
    },
  );
}

/** Dispatch may be switched off in local dev (Actions can't reach localhost). */
export function dispatchEnabled(): boolean {
  return optionalEnv("DISPATCH_ENABLED", "true") === "true";
}