import { beforeEach, describe, expect, it, vi } from "vitest";
import { syncInstallationRepos } from "./github-sync";

const mocks = vi.hoisted(() => ({
  installationFindUnique: vi.fn(),
  repoFindMany: vi.fn(),
  repoCreate: vi.fn(),
  repoUpdate: vi.fn(),
  mintInstallationToken: vi.fn(),
  githubApi: vi.fn(),
}));

vi.mock("./db", () => ({
  prisma: {
    installation: { findUnique: mocks.installationFindUnique },
    repo: {
      findMany: mocks.repoFindMany,
      create: mocks.repoCreate,
      update: mocks.repoUpdate,
    },
  },
}));
vi.mock("./github/app", () => ({
  mintInstallationToken: mocks.mintInstallationToken,
  githubApi: mocks.githubApi,
}));

describe("installation repository sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.installationFindUnique.mockResolvedValue({ appInstallationId: "app-install-a" });
    mocks.mintInstallationToken.mockResolvedValue({ token: "installation-token" });
    mocks.repoFindMany.mockResolvedValue([
      { id: "repo-keep", fullName: "org/keep", enabled: true },
      { id: "repo-revoked", fullName: "org/revoked", enabled: true },
    ]);
    mocks.githubApi
      .mockResolvedValueOnce({
        repositories: [
          ...Array.from({ length: 99 }, (_, index) => ({ full_name: `org/repo-${index}`, private: false, visibility: "public" })),
          { full_name: "org/keep", private: false, visibility: "public" },
        ],
      })
      .mockResolvedValueOnce({ repositories: [{ full_name: "org/new", private: false, visibility: "public" }] });
  });

  it("paginates before deciding which repositories were revoked", async () => {
    const result = await syncInstallationRepos("installation-a");

    expect(mocks.githubApi).toHaveBeenNthCalledWith(
      1,
      "installation-token",
      "/installation/repositories?per_page=100&page=1",
    );
    expect(mocks.githubApi).toHaveBeenNthCalledWith(
      2,
      "installation-token",
      "/installation/repositories?per_page=100&page=2",
    );
    expect(result.total).toBe(101);
    expect(result.added).toContain("org/new");
    expect(result.revoked).toEqual(["org/revoked"]);
    expect(mocks.repoUpdate).toHaveBeenCalledWith({
      where: { id: "repo-revoked" },
      data: { enabled: false },
    });
  });

  it("disables a public repository that became private and skips unknown visibility", async () => {
    mocks.githubApi.mockReset().mockResolvedValue({ repositories: [
      { full_name: "org/keep", private: true },
      { full_name: "org/unknown" },
      { full_name: "org/internal", private: false, visibility: "internal" },
    ] });
    const result = await syncInstallationRepos("installation-a");
    expect(result.total).toBe(0);
    expect(mocks.repoCreate).not.toHaveBeenCalled();
    expect(mocks.repoUpdate).toHaveBeenCalledWith({
      where: { id: "repo-keep" }, data: { enabled: false },
    });
  });

  it("does not automatically resume a paused repository when it becomes public", async () => {
    mocks.githubApi.mockReset().mockResolvedValue({ repositories: [{ full_name: "org/keep", private: false, visibility: "public" }] });
    mocks.repoFindMany.mockResolvedValue([{ id: "repo-keep", fullName: "org/keep", enabled: false }]);
    await syncInstallationRepos("installation-a");
    expect(mocks.repoUpdate).not.toHaveBeenCalled();
  });
});
