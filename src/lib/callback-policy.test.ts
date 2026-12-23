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
