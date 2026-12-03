/**
 * Secret encryption for BYOK LLM keys (AES-256-GCM).
 *
 * Keys are user credentials at rest: a leaked DB dump must not yield working
 * API keys. GCM gives confidentiality + integrity (the auth tag makes any
 * tampering detectable instead of silently decrypting garbage). Format:
 *   v1.<iv>.<authTag>.<ciphertext>   (all base64url)
 */

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { requireEnv } from "./env";

const VERSION = "v1";
const IV_BYTES = 12; // GCM standard nonce length
const KEY_BYTES = 32; // AES-256

function encryptionKey(): Buffer {
  const raw = requireEnv("ENCRYPTION_KEY").trim();
  const key = Buffer.from(raw, "hex");
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `ENCRYPTION_KEY must be ${KEY_BYTES} bytes as hex (${KEY_BYTES * 2} chars), got ${key.length}`,
    );
  }
  return key;
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), authTag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptSecret(blob: string): string {
  const [version, ivB64, tagB64, ciphertextB64] = blob.split(".");
  if (version !== VERSION || !ivB64 || !tagB64 || !ciphertextB64) {
    throw new Error("malformed encrypted secret");
  }
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextB64, "base64url")),
    decipher.final(), // throws on tampered ciphertext/tag — integrity, not confidentiality, fails loudly
  ]).toString("utf8");
}