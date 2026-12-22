import { beforeEach, describe, expect, it, vi } from "vitest";
import { syncUserAndInstallations } from "./auth-sync";

const mocks = vi.hoisted(() => ({
  userUpsert: vi.fn(),
  installationUpsert: vi.fn(),
  userUpdate: vi.fn(),
  listUserInstallations: vi.fn(),
}));

vi.mock("./db", () => ({
  prisma: {
    user: {
      upsert: mocks.userUpsert,
      update: mocks.userUpdate,
    },
    installation: { upsert: mocks.installationUpsert },
  },
}));
vi.mock("./github/app", () => ({ listUserInstallations: mocks.listUserInstallations }));

describe("user installation sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userUpsert.mockResolvedValue({ id: "user-a" });
    mocks.installationUpsert
      .mockResolvedValueOnce({ id: "installation-a" })
      .mockResolvedValueOnce({ id: "installation-c" });
    mocks.listUserInstallations.mockResolvedValue([
      { id: 101, account: { login: "account-a" }, repository_selection: "selected" },
      { id: 103, account: { login: "account-c" }, repository_selection: "all" },
    ]);
  });

  it("syncs only installations returned for the OAuth user and replaces stale links", async () => {
    await syncUserAndInstallations({
      githubUserId: "gh-user-a",
      login: "user-a",
      accessToken: "oauth-token-a",
    });

    expect(mocks.listUserInstallations).toHaveBeenCalledWith("oauth-token-a");
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: "user-a" },
      data: {
        installations: {
          set: [{ id: "installation-a" }, { id: "installation-c" }],
        },
      },
    });
  });
});
