/** Server actions for dashboard mutations (called from server-action forms). */
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "./db";
import { removeInstallationKey, saveInstallationKey } from "./byok";

export async function toggleRepoEnabled(repoId: string, enabled: boolean): Promise<void> {
  await prisma.repo.update({ where: { id: repoId }, data: { enabled } });
  revalidatePath("/dashboard");
}

const VALID_STRICTNESS = ["relaxed", "balanced", "strict"] as const;

export async function updateRepoRules(formData: FormData): Promise<void> {
  const repoId = String(formData.get("repoId") ?? "");
  const strictness = String(formData.get("strictness") ?? "balanced");
  const ignorePaths = String(formData.get("ignorePaths") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const customInstructions = String(formData.get("customInstructions") ?? "").trim();
  const dailyCap = Math.max(1, Math.min(500, Number(formData.get("dailyCap") ?? 50) || 50));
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
  revalidatePath("/dashboard");
}

export async function saveLlmKeyForm(formData: FormData): Promise<void> {
  const installationId = String(formData.get("installationId") ?? "");
  const provider = String(formData.get("provider") ?? "") as "nvidia" | "openrouter";
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  if (!installationId || !apiKey) return;
  await saveInstallationKey(installationId, provider, apiKey);
  revalidatePath("/dashboard/settings");
}

export async function removeLlmKeyForm(formData: FormData): Promise<void> {
  const installationId = String(formData.get("installationId") ?? "");
  const provider = String(formData.get("provider") ?? "") as "nvidia" | "openrouter";
  if (!installationId) return;
  await removeInstallationKey(installationId, provider);
  revalidatePath("/dashboard/settings");
}