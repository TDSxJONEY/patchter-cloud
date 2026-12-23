import { afterEach, describe, expect, it, vi } from "vitest";
import { isPublicRepository, requirePublicRepository, RepositoryPolicyError } from "./public-repository";
import { githubApi, mintInstallationToken } from "./github/app";
vi.mock("./github/app", () => ({ githubApi: vi.fn(), mintInstallationToken: vi.fn() }));
afterEach(() => vi.resetAllMocks());

describe("public repository policy", () => {
  it.each([null, {}, { private: true }, { private: "false" },
    { private: false, visibility: "internal" }, { private: false, visibility: "private" }])(
    "denies private, unknown or contradictory metadata %o", (repo) => {
      expect(isPublicRepository(repo)).toBe(false);
    });
  it.each([{ private: false, visibility: "public" }])(
    "accepts explicit public metadata %o", (repo) => expect(isPublicRepository(repo)).toBe(true));
  it("checks current visibility again instead of caching a previous decision", async () => {
    vi.mocked(mintInstallationToken).mockResolvedValue({ token: "metadata", expiresAt: new Date() });
    vi.mocked(githubApi).mockResolvedValueOnce({ full_name: "owner/repo", private: false, visibility: "public" })
      .mockResolvedValueOnce({ full_name: "owner/repo", private: true });
    await requirePublicRepository("31", "owner/repo");
    await expect(requirePublicRepository("31", "owner/repo")).rejects.toThrow(RepositoryPolicyError);
    expect(mintInstallationToken).toHaveBeenCalledWith("31", {
      repositories: ["repo"], permissions: { metadata: "read" },
    });
    expect(githubApi).toHaveBeenCalledWith("metadata", "/repos/owner/repo", {
      cache: "no-store", redirect: "error",
    });
  });
  it("fails closed on an unavailable API", async () => {
    vi.mocked(mintInstallationToken).mockRejectedValue(new Error("private server response"));
    await expect(requirePublicRepository("31", "owner/repo")).rejects.toThrow(
      "Only verified public repositories are supported");
  });
});
