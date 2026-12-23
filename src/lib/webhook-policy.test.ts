import { beforeEach, expect, it, vi } from "vitest";
import { processWebhookEvent } from "./webhooks";
import { requirePublicRepository } from "./public-repository";
const db = vi.hoisted(() => ({
  repo: { updateMany: vi.fn(), upsert: vi.fn() },
  job: { findMany: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
  review: { updateMany: vi.fn(), create: vi.fn() },
  installation: { upsert: vi.fn() }, $transaction: vi.fn(),
}));
vi.mock("./db", () => ({ prisma: db }));
vi.mock("./public-repository", async importOriginal => ({
  ...await importOriginal<typeof import("./public-repository")>(), requirePublicRepository: vi.fn(),
}));
vi.mock("./byok", () => ({ resolveLlmKeys: vi.fn() }));
vi.mock("./quota", () => ({ checkDailyQuota: vi.fn(), effectiveDailyCap: vi.fn(), reserveDailyQuota: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
  db.job.findMany.mockResolvedValue([{ id: "queued-job" }, { id: "running-job" }]);
  db.installation.upsert.mockResolvedValue({ id: "tenant" });
});
it.each(["pull_request", "issue_comment", "repository"])(
  "rejects private %s before persisting incoming content", async event => {
    const result = await processWebhookEvent(event, {
      action: event === "repository" ? "privatized" : "created",
      installation: { id: 31 },
      repository: { full_name: "owner/repo", private: true },
      comment: { body: "confidential", user: { login: "user" } },
    }, "d");
    expect(result.detail).toContain("Only verified public");
    expect(db.job.create).not.toHaveBeenCalled();
    expect(db.review.create).not.toHaveBeenCalled();
    expect(db.installation.upsert).not.toHaveBeenCalled();
    expect(db.repo.updateMany).toHaveBeenCalledWith({
      where: { fullName: "owner/repo", installation: { appInstallationId: "31" } },
      data: { enabled: false },
    });
    expect(db.job.updateMany).toHaveBeenCalled();
  });
it("rejects an old public delivery after the repository becomes private", async () => {
  vi.mocked(requirePublicRepository).mockRejectedValue(new Error("private"));
  await processWebhookEvent("pull_request", {
    action: "opened", installation: { id: 31 },
    repository: { full_name: "owner/repo", private: false },
  }, "old-delivery");
  expect(db.job.create).not.toHaveBeenCalled();
  expect(db.repo.updateMany).toHaveBeenCalled();
});
it.each([{}, { private: true }, { private: false, visibility: "internal" }])(
  "does not add a nonpublic repository from installation sync %o", async metadata => {
    await processWebhookEvent("installation_repositories", {
      action: "added", installation: { id: 31 },
      repositories_added: [{ full_name: "owner/repo", ...metadata }],
    }, "d");
    expect(db.repo.upsert).not.toHaveBeenCalled();
    expect(db.repo.updateMany).toHaveBeenCalledWith({
      where: { installationId: "tenant", fullName: "owner/repo" }, data: { enabled: false },
    });
  });
