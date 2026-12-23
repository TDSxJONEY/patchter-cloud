import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/jobs/[job_id]/callback/route";
import { signJobToken } from "./jobs";
import { requirePublicJob } from "./job-policy";
const db = vi.hoisted(() => ({
  job: { findUnique: vi.fn(), update: vi.fn() },
  review: { updateMany: vi.fn() }, usageEvent: { upsert: vi.fn() }, $transaction: vi.fn(),
}));
vi.mock("./db", () => ({ prisma: db }));
vi.mock("./job-policy", () => ({ requirePublicJob: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
it("rejects results if a running review's repository became private", async () => {
  db.job.findUnique.mockResolvedValue({ id: "j", status: "running" });
  vi.mocked(requirePublicJob).mockRejectedValue(new Error("private"));
  const exp = Math.floor(Date.now() / 1000) + 300;
  const response = await POST(new Request("https://local.invalid", {
    method: "POST", headers: { authorization: `Bearer j.${exp}.${signJobToken("j", exp)}` },
    body: JSON.stringify({ status: "success", summary: "must not persist", trace: { sensitive: true } }),
  }), { params: Promise.resolve({ job_id: "j" }) });
  expect(response.status).toBe(403);
  expect(db.$transaction).not.toHaveBeenCalled();
  expect(db.review.updateMany).not.toHaveBeenCalled();
  expect(db.usageEvent.upsert).not.toHaveBeenCalled();
});

it("persists a permitted callback once and deduplicates the retry", async () => {
  const job = { id: "fixture-job", status: "running", installationId: "fixture-installation", updatedAt: new Date("2026-01-01T00:00:00Z") };
  db.job.findUnique.mockResolvedValueOnce(job).mockResolvedValueOnce({ ...job, status: "completed" });
  vi.mocked(requirePublicJob).mockResolvedValue(job as never);
  db.$transaction.mockResolvedValue([]);
  const exp = Math.floor(Date.now() / 1000) + 300;
  const request = () => new Request("https://local.invalid/api/jobs/fixture-job/callback", {
    method: "POST",
    headers: { authorization: `Bearer fixture-job.${exp}.${signJobToken("fixture-job", exp)}` },
    body: JSON.stringify({ status: "success", summary: "fixture review", tokens: 12 }),
  });
  const ctx = { params: Promise.resolve({ job_id: "fixture-job" }) };

  const first = await POST(request(), ctx);
  expect(first.status).toBe(200);
  expect(await first.json()).toEqual({ ok: true });
  expect(db.$transaction).toHaveBeenCalledTimes(1);
  expect(db.review.updateMany).toHaveBeenCalledWith({
    where: { jobId: "fixture-job" },
    data: expect.objectContaining({ status: "success", summary: "fixture review", tokens: 12 }),
  });
  expect(db.usageEvent.upsert).toHaveBeenCalledTimes(1);

  const retry = await POST(request(), ctx);
  expect(retry.status).toBe(200);
  expect(await retry.json()).toEqual({ ok: true, deduped: true });
  expect(db.$transaction).toHaveBeenCalledTimes(1);
  expect(db.usageEvent.upsert).toHaveBeenCalledTimes(1);
});
