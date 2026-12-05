/** Server actions for dashboard mutations (called from server-action forms). */
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "./db";
import { removeInstallationKey } from "./byok";
import { BYOK_DAILY_CAP_CEILING, MIN_DAILY_CAP } from "./quota";
import type { SyncResult } from "./github-sync";

/** Onboarding's "I've connected — sync now".
 *
 *  With zero installations there is no installationId to sync repos FROM, so
 *  the usual syncReposAction cannot help: the installations themselves have to
 *  be discovered first. That is the same login-time discovery
 *  syncUserAndInstallations performs, re-run on demand because a fresh install
 *  happens after the OAuth callback already returned. */
export async function syncInstallationsAction(): Promise<void> {
  const { auth } = await import("./auth");
  const { syncUserAndInstallations } = await import("./auth-sync");
  const session = await auth();
  const user = session?.user;
  if (!user?.githubUserId) {
    // nothing to attach installations to; the layout's 0-install gate keeps
    // the user on /onboarding rather than dropping them on an empty dashboard
    revalidatePath("/dashboard");
    return;
  }
  try {
    await syncUserAndInstallations({
      githubUserId: user.githubUserId,
      login: user.login ?? "",
    });
  } catch (error) {
    // A GitHub API failure here is expected (no install yet, or a slow App
    // API). The onboarding form surfaces its own error; this just must not
    // throw out of the action and leave the button spinning forever.
    console.error("[onboarding] installation sync failed:", error);
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/repositories");
}

export async function toggleRepoEnabled(repoId: string, enabled: boolean): Promise<void> {
  await prisma.repo.update({ where: { id: repoId }, data: { enabled } });
  // Both surfaces read repo state: the Overview's "Active repos" KPI and the
  // Repositories split pane. Revalidating only one leaves the other stale.
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/repositories");
}

const VALID_STRICTNESS = ["relaxed", "balanced", "strict"] as const;

export async function syncReposAction(
  formDataOrId: FormData | string,
): Promise<SyncResult> {
  const installationId =
    typeof formDataOrId === "string"
      ? formDataOrId
      : String(formDataOrId.get("installationId") ?? "");
  if (!installationId) {
    return { added: [], revoked: [], total: 0 };
  }
  const { syncInstallationRepos } = await import("./github-sync");
  const result = await syncInstallationRepos(installationId);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/repositories");
  return result;
}

export async function updateRepoRules(formData: FormData): Promise<void> {
  const repoId = String(formData.get("repoId") ?? "");
  const strictness = String(formData.get("strictness") ?? "balanced");
  const ignorePaths = String(formData.get("ignorePaths") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const customInstructions = String(formData.get("customInstructions") ?? "").trim();
  // BYOK range only: the free hosted tier ignores this number entirely (flat
  // 10/day), so allowing 1..500 let users configure a cap the engine would
  // never honour — a lie in the UI. 10 is the free-tier ceiling (a BYOK install
  // can never be set below what free tier grants) and 100 the BYOK ceiling.
  const dailyCap = Math.max(
    MIN_DAILY_CAP,
    Math.min(BYOK_DAILY_CAP_CEILING, Number(formData.get("dailyCap") ?? 50) || 50),
  );
  if (!repoId) return;
  await prisma.repo.update({
    where: { id: repoId },
    data: {
      strictness: (VALID_STRICTNESS as readonly string[]).includes(strictness)
        ? strictness
        : "balanced",
      ignorePaths,
      customInstructions: customInstructions || null,
      dailyCap,
    },
  });
  // rules are rendered from the Repositories page, so that path must refresh
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/repositories");
}

export type KeyActionResult = { ok: boolean; message: string };

/** Save & Verify: live GET /models first, encrypt only on a 200. */
export async function saveAndVerifyLlmKeyForm(
  formData: FormData,
): Promise<KeyActionResult> {
  const installationId = String(formData.get("installationId") ?? "");
  const provider = String(formData.get("provider") ?? "") as "nvidia" | "openrouter";
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  if (!installationId || !apiKey) {
    return { ok: false, message: "installation and key are required" };
  }
  const { verifyProviderKey, saveInstallationKey } = await import("./byok");
  const verified = await verifyProviderKey(provider, apiKey);
  if (!verified.ok) {
    return { ok: false, message: verified.error ?? "key verification failed" };
  }
  await saveInstallationKey(installationId, provider, apiKey);
  revalidatePath("/dashboard/settings");
  return { ok: true, message: "Key verified and saved (encrypted at rest)" };
}

export async function removeLlmKeyForm(formData: FormData): Promise<void> {
  const installationId = String(formData.get("installationId") ?? "");
  const provider = String(formData.get("provider") ?? "") as "nvidia" | "openrouter";
  if (!installationId) return;
  await removeInstallationKey(installationId, provider);
  revalidatePath("/dashboard/settings");
}