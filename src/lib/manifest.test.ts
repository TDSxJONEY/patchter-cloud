import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/jobs/[job_id]/manifest/route";
import { signJobToken } from "./jobs";
import { requirePublicJob } from "./job-policy";
vi.mock("./job-policy", () => ({ requirePublicJob: vi.fn() }));

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  job: { findUnique: vi.fn(), updateMany: vi.fn() },
  repo: { findFirst: vi.fn() },
  review: { findFirst: vi.fn(), updateMany: vi.fn() },
}));
const mint = vi.hoisted(() => vi.fn());
const keys = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/github/app", () => ({ mintInstallationToken: mint }));
vi.mock("@/lib/byok", () => ({ resolveLlmKeys: keys }));

const job = {
  id: "job-1",
  installation: { id: "tenant-1", appInstallationId: "31", suspended: false },
  repoFullName: "customer/project",
  prNumber: 3,
  status: "dispatched",
  manifestConsumed: false,
};

async function manifest() {
  const exp = Math.floor(Date.now() / 1000) + 300;
  const token = signJobToken(job.id, exp);
  return GET(new Request("https://cloud.example/api/jobs/job-1/manifest", {
    headers: { authorization: `Bearer ${job.id}.${exp}.${token}` },
  }), { params: Promise.resolve({ job_id: job.id }) });
}

describe("review manifest", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requirePublicJob).mockResolvedValue(job as never);
    db.$transaction.mockImplementation((fn) => fn(db));
    db.job.findUnique.mockResolvedValue(job);
    db.job.updateMany.mockResolvedValue({ count: 1 });
    db.repo.findFirst.mockResolvedValue({ id: "tenant-1-project", enabled: true });
    db.review.findFirst.mockResolvedValue(null);
    mint.mockResolvedValue({ token: "review-token", expiresAt: new Date() });
    keys.mockResolvedValue({ keys: {} });
  });

  it("restricts the engine token and previous findings to the reviewed repository", async () => {
    const response = await manifest();
    expect(response.status).toBe(200);
    expect(mint).toHaveBeenCalledWith("31", {
      repositories: ["project"],
      permissions: { contents: "read", pull_requests: "write", issues: "write" },
    });
    expect(db.review.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ pr: { repoId: "tenant-1-project", number: 3 } }),
    }));
    expect(keys).toHaveBeenCalledWith("tenant-1");
  });
  it("withholds keys and context when the repository becomes private after dispatch", async () => {
    vi.mocked(requirePublicJob).mockRejectedValue(new Error("private"));
    expect((await manifest()).status).toBe(403);
    expect(mint).not.toHaveBeenCalled();
    expect(keys).not.toHaveBeenCalled();
    expect(db.review.findFirst).not.toHaveBeenCalled();
    expect(db.job.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    { manifestConsumed: true },
    { status: "failed" },
    { installation: { ...job.installation, suspended: true } },
  ])("refuses an ineligible job before minting credentials (%o)", async (change) => {
    db.job.findUnique.mockResolvedValue({ ...job, ...change });
    expect((await manifest()).status).toBe(409);
    expect(mint).not.toHaveBeenCalled();
    expect(keys).not.toHaveBeenCalled();
  });

  it("keeps a job claimable if fetching review context fails", async () => {
    db.review.findFirst.mockRejectedValue(new Error("database unavailable"));
    await expect(manifest()).rejects.toThrow("database unavailable");
    expect(db.job.updateMany).not.toHaveBeenCalled();
  });

  it("withholds credentials after a repository is paused", async () => {
    db.repo.findFirst.mockResolvedValue({ id: "tenant-1-project", enabled: false });
    expect((await manifest()).status).toBe(409);
    expect(mint).not.toHaveBeenCalled();
    expect(keys).not.toHaveBeenCalled();
    expect(db.review.updateMany).toHaveBeenCalledWith({
      where: { jobId: job.id },
      data: expect.objectContaining({ status: "failed" }),
    });
  });

  it("returns no credentials if another worker claims the job first", async () => {
    db.job.updateMany.mockResolvedValue({ count: 0 });
    const response = await manifest();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "manifest already consumed" });
  });
});
