import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ForbiddenError,
  UnauthorizedError,
  requireInstallationAccess,
  requireRepoAccess,
  requireReviewAccess,
  requireUser,
} from "./access";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  installationFindFirst: vi.fn(),
  repoFindFirst: vi.fn(),
  reviewFindFirst: vi.fn(),
}));

vi.mock("./auth", () => ({ auth: mocks.auth }));
vi.mock("./db", () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    installation: { findFirst: mocks.installationFindFirst },
    repo: { findFirst: mocks.repoFindFirst },
    review: { findFirst: mocks.reviewFindFirst },
  },
}));

describe("dashboard access boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { githubUserId: "gh-user-a" } });
    mocks.userFindUnique.mockResolvedValue({ id: "db-user-a" });
  });

  it("rejects anonymous requests before querying ownership", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });

  it("requires the installation-to-user relation", async () => {
    mocks.installationFindFirst.mockResolvedValue(null);

    await expect(requireInstallationAccess("installation-b")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocks.installationFindFirst).toHaveBeenCalledWith({
      where: { id: "installation-b", users: { some: { id: "db-user-a" } } },
    });
  });

  it("requires repository ownership through its installation", async () => {
    mocks.repoFindFirst.mockResolvedValue(null);

    await expect(requireRepoAccess("repo-b")).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocks.repoFindFirst).toHaveBeenCalledWith({
      where: { id: "repo-b", installation: { users: { some: { id: "db-user-a" } } } },
      include: { installation: true },
    });
  });

  it("requires review ownership through its repository installation", async () => {
    mocks.reviewFindFirst.mockResolvedValue(null);

    await expect(requireReviewAccess("review-b")).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocks.reviewFindFirst).toHaveBeenCalledWith({
      where: {
        id: "review-b",
        pr: { repo: { installation: { users: { some: { id: "db-user-a" } } } } },
      },
      include: { pr: { include: { repo: true } } },
    });
  });
});
