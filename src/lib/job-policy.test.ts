import { beforeEach, expect, it, vi } from "vitest";
import { requirePublicJob } from "./job-policy";
import { requirePublicRepository } from "./public-repository";
const db = vi.hoisted(() => ({
  job: { findUnique: vi.fn(), updateMany: vi.fn() },
  review: { updateMany: vi.fn() }, $transaction: vi.fn(),
}));
vi.mock("./db", () => ({ prisma: db }));
vi.mock("./public-repository", () => ({
  requirePublicRepository: vi.fn(), PUBLIC_ONLY: "Only verified public repositories are supported",
}));
beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(fn => fn(db));
  db.job.updateMany.mockResolvedValue({ count: 1 });
});
it.each(["queued", "dispatched", "running"])("stops %s work when visibility changes", async status => {
  db.job.findUnique.mockResolvedValue({
    id: "j", status, repoFullName: "owner/repo",
    installation: { appInstallationId: "31", suspended: false },
  });
  vi.mocked(requirePublicRepository).mockRejectedValue(new Error("private"));
  await expect(requirePublicJob("j")).rejects.toThrow("Only verified public");
  expect(db.job.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "j", status: { in: ["queued", "dispatched", "running"] } },
    data: expect.objectContaining({ status: "failed" }),
  }));
  expect(db.review.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { jobId: "j" }, data: expect.objectContaining({ status: "failed" }),
  }));
});
it("accepts a freshly verified public job", async () => {
  const job = { id: "j", status: "queued", repoFullName: "owner/repo",
    installation: { appInstallationId: "31", suspended: false } };
  db.job.findUnique.mockResolvedValue(job);
  await expect(requirePublicJob("j")).resolves.toBe(job);
  expect(requirePublicRepository).toHaveBeenCalledWith("31", "owner/repo");
  expect(db.$transaction).not.toHaveBeenCalled();
});
