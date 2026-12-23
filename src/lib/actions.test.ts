import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePublicRepository } from "./public-repository";
vi.mock("./public-repository", () => ({ requirePublicRepository: vi.fn() }));
import {
  removeLlmKeyForm,
  saveAndVerifyLlmKeyForm,
  toggleRepoEnabled,
  updateRepoRules,
} from "./actions";

const mocks = vi.hoisted(() => ({
  requireInstallationAccess: vi.fn(),
  requireRepoAccess: vi.fn(),
  repoUpdate: vi.fn(),
  verifyProviderKey: vi.fn(),
  saveInstallationKey: vi.fn(),
  removeInstallationKey: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("./access", () => ({
  requireInstallationAccess: mocks.requireInstallationAccess,
  requireRepoAccess: mocks.requireRepoAccess,
}));
vi.mock("./db", () => ({ prisma: { repo: { update: mocks.repoUpdate } } }));
vi.mock("./byok", () => ({
  verifyProviderKey: mocks.verifyProviderKey,
  saveInstallationKey: mocks.saveInstallationKey,
  removeInstallationKey: mocks.removeInstallationKey,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

describe("dashboard mutation authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireInstallationAccess.mockResolvedValue({ id: "installation-a" });
    mocks.requireRepoAccess.mockResolvedValue({
      id: "repo-a", fullName: "owner/repo", installation: { appInstallationId: "31" },
    });
    vi.mocked(requirePublicRepository).mockReset();
    mocks.verifyProviderKey.mockResolvedValue({ ok: true });
  });

  it("does not mutate a forged repo id when ownership fails", async () => {
    mocks.requireRepoAccess.mockRejectedValue(new Error("forbidden"));

    await expect(toggleRepoEnabled("repo-forged", true)).rejects.toThrow("forbidden");
    expect(mocks.repoUpdate).not.toHaveBeenCalled();
  });
  it("cannot enable an owned repository that is now private", async () => {
    vi.mocked(requirePublicRepository).mockRejectedValue(new Error("private"));
    await expect(toggleRepoEnabled("repo-a", true)).rejects.toThrow("private");
    expect(mocks.repoUpdate).not.toHaveBeenCalled();
  });

  it("does not update rules for a repo belonging to another user", async () => {
    mocks.requireRepoAccess.mockRejectedValue(new Error("forbidden"));
    const form = new FormData();
    form.set("repoId", "repo-other-user");
    form.set("strictness", "strict");

    await expect(updateRepoRules(form)).rejects.toThrow("forbidden");
    expect(mocks.repoUpdate).not.toHaveBeenCalled();
  });

  it("does not save a key for an installation the user cannot access", async () => {
    mocks.requireInstallationAccess.mockRejectedValue(new Error("forbidden"));
    const form = new FormData();
    form.set("installationId", "installation-forged");
    form.set("provider", "nvidia");
    form.set("apiKey", "secret-key");

    await expect(saveAndVerifyLlmKeyForm(form)).rejects.toThrow("forbidden");
    expect(mocks.verifyProviderKey).not.toHaveBeenCalled();
    expect(mocks.saveInstallationKey).not.toHaveBeenCalled();
  });

  it("does not remove a key for another user's installation", async () => {
    mocks.requireInstallationAccess.mockRejectedValue(new Error("forbidden"));
    const form = new FormData();
    form.set("installationId", "installation-other-user");
    form.set("provider", "openrouter");

    await expect(removeLlmKeyForm(form)).rejects.toThrow("forbidden");
    expect(mocks.removeInstallationKey).not.toHaveBeenCalled();
  });
});
