/** BYOK key storage: encrypted at rest, resolved per installation with an
 *  explicit fallback order (stored keys -> beta env keys -> nothing). */

import { prisma } from "./db";
import { encryptSecret, decryptSecret } from "./crypto";
import { optionalEnv } from "./env";

export type LlmProviderName = "nvidia" | "openrouter";

export const LLM_PROVIDERS: LlmProviderName[] = ["nvidia", "openrouter"];

export async function saveInstallationKey(
  installationId: string,
  provider: LlmProviderName,
  plaintext: string,
): Promise<void> {
  const encryptedKey = encryptSecret(plaintext.trim());
  await prisma.llmKey.upsert({
    where: { installationId_provider: { installationId, provider } },
    create: { installationId, provider, encryptedKey },
    update: { encryptedKey },
  });
}

export async function removeInstallationKey(
  installationId: string,
  provider: LlmProviderName,
): Promise<void> {
  await prisma.llmKey.deleteMany({ where: { installationId, provider } });
}

/** Which providers have a key stored (never returns the key itself). */
export async function installationKeyStatus(
  installationId: string,
): Promise<Record<LlmProviderName, boolean>> {
  const rows = await prisma.llmKey.findMany({
    where: { installationId },
    select: { provider: true },
  });
  const stored = new Set(rows.map((row) => row.provider));
  return {
    nvidia: stored.has("nvidia"),
    openrouter: stored.has("openrouter"),
  };
}

/** Resolve the keys the runner should use for this installation. */
export async function resolveLlmKeys(installationId: string): Promise<{
  keys: Partial<Record<LlmProviderName, string>>;
  source: "byok" | "beta-env" | "none";
}> {
  const rows = await prisma.llmKey.findMany({ where: { installationId } });
  const keys: Partial<Record<LlmProviderName, string>> = {};
  for (const row of rows) {
    try {
      keys[row.provider as LlmProviderName] = decryptSecret(row.encryptedKey);
    } catch {
      // a corrupt/rotated-key row is skipped rather than failing the whole run
    }
  }
  if (keys.nvidia || keys.openrouter) return { keys, source: "byok" };

  // Beta fallback (Phase 2 env stand-in) until every installation has keys.
  const beta = {
    nvidia: optionalEnv("PATCHER_BETA_NVIDIA_API_KEY", ""),
    openrouter: optionalEnv("PATCHER_BETA_OPENROUTER_API_KEY", ""),
  };
  if (beta.nvidia || beta.openrouter) return { keys: beta, source: "beta-env" };
  return { keys: {}, source: "none" };
}