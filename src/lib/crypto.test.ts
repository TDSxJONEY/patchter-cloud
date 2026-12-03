/** Encryption round-trip + tamper detection tests. */
import { describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret } from "./crypto";

// deterministic test key: 32 bytes as hex
process.env.ENCRYPTION_KEY = "a".repeat(64);

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a secret", () => {
    const blob = encryptSecret("nvapi-super-secret");
    expect(blob.startsWith("v1.")).toBe(true);
    expect(decryptSecret(blob)).toBe("nvapi-super-secret");
  });

  it("produces different ciphertext each time (random IV)", () => {
    const first = encryptSecret("same-input");
    const second = encryptSecret("same-input");
    expect(first).not.toBe(second);
    expect(decryptSecret(first)).toBe(decryptSecret(second));
  });

  it("rejects a tampered ciphertext (GCM auth tag)", () => {
    const blob = encryptSecret("do-not-tamper");
    const [version, iv, tag, ciphertext] = blob.split(".");
    const flipped = Buffer.from(ciphertext, "base64url");
    flipped[0] ^= 0xff;
    const tampered = [version, iv, tag, flipped.toString("base64url")].join(".");
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("rejects a malformed blob", () => {
    expect(() => decryptSecret("v1.only-two-fields")).toThrow(/malformed/);
    expect(() => decryptSecret("v2.a.b.c")).toThrow(/malformed/);
  });

  it("rejects a wrong-length key", () => {
    const original = process.env.ENCRYPTION_KEY;
    process.env.ENCRYPTION_KEY = "abcd";
    expect(() => encryptSecret("x")).toThrow(/32 bytes/);
    process.env.ENCRYPTION_KEY = original;
  });
});