/** Server actions for dashboard mutations (called from server-action forms). */
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "./db";
import { removeInstallationKey, saveInstallationKey } from "./byok";

export async function toggleRepoEnabled(repoId: string, enabled: boolean): Promise<void> {
  await prisma.repo.update({ where: { id: repoId }, data: { enabled } });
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