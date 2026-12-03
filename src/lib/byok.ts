/** BYOK key storage: encrypted at rest, resolved per installation with an
 *  explicit fallback order (stored keys -> beta env keys -> nothing). */

import { prisma } from "./db";
import { encryptSecret, decryptSecret } from "./crypto";
import { optionalEnv } from "./env";

export type LlmProviderName = "nvidia" | "openrouter";

export const LLM_PROVIDERS: LlmProviderName[] = ["nvidia", "openrouter"];

const MODELS_ENDPOINTS: Record<LlmProviderName, string> = {
  nvidia: "https://integrate.api.nvidia.com/v1/models",
  openrouter: "https://openrouter.ai/api/v1/models",
};

const KEY_SIGNUP_LINKS: Record<LlmProviderName, string> = {
  nvidia: "https://build.nvidia.com",
  openrouter: "https://openrouter.ai/keys",
};

export function keySignupLink(provider: LlmProviderName): string {
  return KEY_SIGNUP_LINKS[provider];
}

/** Last 4 chars — display-only hint so the UI can show ••••abcd. */
export function keyHint(plaintext: string): string {
  const trimmed = plaintext.trim();
  return trimmed.length <= 4 ? "••••" : `••••${trimmed.slice(-4)}`;
}

/**
 * Verify a key with a lightweight GET /models (5s timeout) BEFORE encrypting.
 * Stores only after a 200: a typo'd key must fail loudly at save time, not
 * silently at the first review. Never throws — returns a result the UI shows.
 */
export async function verifyProviderKey(
  provider: LlmProviderName,
  plaintext: string,
): Promise<{ ok: boolean; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetch(MODELS_ENDPOINTS[provider], {
      headers: { Authorization: `Bearer ${plaintext.trim()}` },
      signal: controller.signal,
    });
    if (response.ok) return { ok: true };
    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: `unauthorized (${response.status}) — check the key` };
    }
    return { ok: false, error: `provider returned ${response.status}` };
  } catch (error) {
    const name = (error as Error).name;
    if (name === "AbortError") {
      return { ok: false, error: "verification timed out after 5s (provider slow?)" };
    }
    return { ok: false, error: `network error: ${(error as Error).message}` };
  } finally {
    clearTimeout(timer);
  }
}

export async function saveInstallationKey(
  installationId: string,
  provider: LlmProviderName,
  plaintext: string,
): Promise<void> {
  const trimmed = plaintext.trim();
  const encryptedKey = encryptSecret(trimmed);
  await prisma.llmKey.upsert({
    where: { installationId_provider: { installationId, provider } },
    create: { installationId, provider, encryptedKey, keyHint: keyHint(trimmed) },
    update: { encryptedKey, keyHint: keyHint(trimmed) },
  });
}

export async function removeInstallationKey(
  installationId: string,
  provider: LlmProviderName,
): Promise<void> {
  await prisma.llmKey.deleteMany({ where: { installationId, provider } });
}

/** Which providers have a key stored (+ display hint; never the key). */
export async function installationKeyStatus(
  installationId: string,
): Promise<Record<LlmProviderName, { stored: boolean; keyHint: string | null }>> {
  const rows = await prisma.llmKey.findMany({
    where: { installationId },
    select: { provider: true, keyHint: true },
  });
  const byProvider = new Map(rows.map((row) => [row.provider, row.keyHint]));
  return {
    nvidia: { stored: byProvider.has("nvidia"), keyHint: byProvider.get("nvidia") ?? null },
    openrouter: {
      stored: byProvider.has("openrouter"),
      keyHint: byProvider.get("openrouter") ?? null,
    },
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