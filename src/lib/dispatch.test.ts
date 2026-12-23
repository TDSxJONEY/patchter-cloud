import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dispatchReviewJob, MANIFEST_TTL_SECONDS } from "./jobs";
import { requirePublicJob } from "./job-policy";
vi.mock("./job-policy", () => ({ requirePublicJob: vi.fn() }));

vi.mock("jsonwebtoken", () => ({ default: { sign: () => "app-jwt" } }));

describe("runner dispatch", () => {
  const request = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.mocked(requirePublicJob).mockReset().mockResolvedValue({} as never);
    vi.stubEnv("GITHUB_APP_ID", "1");
    vi.stubEnv("GITHUB_APP_PRIVATE_KEY", "test-key");
    vi.stubEnv("RUNNER_REPO", "service/runner");
    vi.stubEnv("RUNNER_WORKFLOW", "review.yml");
    vi.stubGlobal("fetch", request.mockReset());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses the runner installation even when the job belongs to another account", async () => {
    request
      .mockResolvedValueOnce(Response.json({ id: 72, suspended_at: null }))
      .mockResolvedValueOnce(Response.json({ token: "runner-token", expires_at: "2030-01-01" }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const job = { jobId: "customer-job", installationId: "31" };
    await dispatchReviewJob(job);

    expect(request.mock.calls.map(([url]) => url)).toEqual([
      "https://api.github.com/repos/service/runner/installation",
      "https://api.github.com/app/installations/72/access_tokens",
      "https://api.github.com/repos/service/runner/actions/workflows/review.yml/dispatches",
    ]);
    const [lookup, mint, dispatch] = request.mock.calls.map(([, init]) => init!);
    expect(lookup.headers).toMatchObject({ Authorization: "Bearer app-jwt" });
    expect(JSON.parse(String(mint.body))).toEqual({
      repositories: ["runner"], permissions: { actions: "write" },
    });
    expect(dispatch.method).toBe("POST");
    expect(dispatch.headers).toMatchObject({ Authorization: "Bearer runner-token" });
    const { ref, inputs } = JSON.parse(String(dispatch.body));
    expect(ref).toBe("main");
    expect(inputs).toEqual({ job_id: job.jobId, exp: expect.stringMatching(/^\d+$/) });
    const timeLeft = Number(inputs.exp) - Math.floor(Date.now() / 1000);
    expect(timeLeft).toBeGreaterThan(0);
    expect(timeLeft).toBeLessThanOrEqual(MANIFEST_TTL_SECONDS);
  });

  it("rejects an invalid runner path before contacting GitHub", async () => {
    vi.stubEnv("RUNNER_REPO", "service/../other");
    await expect(dispatchReviewJob({ jobId: "job" })).rejects.toThrow("RUNNER_REPO");
    expect(request).not.toHaveBeenCalled();
  });
  it("never dispatches when a queued repository has become private", async () => {
    vi.mocked(requirePublicJob).mockRejectedValue(new Error("public only"));
    await expect(dispatchReviewJob({ jobId: "job" })).rejects.toThrow("public only");
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    [404, {}],
    [200, { id: 72, suspended_at: "2026-01-01" }],
    [200, { id: null }],
  ] as const)("stops before minting if the runner is unavailable (%i, %o)", async (status, data) => {
    request.mockResolvedValueOnce(Response.json(data, { status }));
    await expect(dispatchReviewJob({ jobId: "job" })).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
