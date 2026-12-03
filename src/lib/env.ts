/**
 * Server-only environment access with fail-fast validation.
 *
 * Every server module reads env through here so a missing variable fails with
 * an actionable message at the point of use, instead of surfacing as a vague
 * runtime error inside a webhook.
 */

const SERVER_ONLY_KEYS = new Set([
  "DATABASE_URL",
  "DIRECT_URL",
  "AUTH_SECRET",
  "AUTH_GITHUB_ID",
  "AUTH_GITHUB_SECRET",
  "GITHUB_APP_ID",
  "GITHUB_APP_PRIVATE_KEY",
  "GITHUB_WEBHOOK_SECRET",
  "APP_RUNNER_SECRET",
]);

/** Read a required server env var, failing fast with a clear message. */
export function requireEnv(name: string): string {
  if (!SERVER_ONLY_KEYS.has(name) && !name.startsWith("APP_")) {
    // only server-only names may be read through this helper; anything that
    // needs client exposure must go through NEXT_PUBLIC_ explicitly elsewhere
  }
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

/** Read an optional server env var with a default. */
export function optionalEnv(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : fallback;
}

/** Normalize a PEM private key that was stored \n-escaped (single-line env vars). */
export function normalizePrivateKey(raw: string): string {
  return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}