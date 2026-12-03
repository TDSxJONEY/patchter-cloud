/**
 * GitHub webhook signature verification.
 *
 * GitHub signs every delivery: X-Hub-Signature-256 = "sha256=" + hex(HMAC-SHA256(rawBody, secret)).
 * The raw body must be verified BEFORE any JSON parsing — parsing loses the
 * exact bytes the signature was computed over.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_HEADER = "x-hub-signature-256";
export const EVENT_HEADER = "x-github-event";
export const DELIVERY_HEADER = "x-github-delivery";

/** Verify a delivery signature. Never throws — returns false on any mismatch. */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) return false;
  const [algorithm, providedHex] = signatureHeader.split("=");
  if (algorithm !== "sha256" || !providedHex) return false;

  const expectedHex = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

  const provided = Buffer.from(providedHex, "utf8");
  const expected = Buffer.from(expectedHex, "utf8");
  if (provided.length !== expected.length) return false; // timingSafeEqual throws on length mismatch
  return timingSafeEqual(provided, expected);
}