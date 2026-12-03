/** Signature verification tests — the security gate of the whole product. */
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { verifyWebhookSignature } from "./webhook";

const SECRET = "test-webhook-secret";
const BODY = JSON.stringify({ action: "opened", number: 1 });

function sign(body: string, secret = SECRET): string {
  const hex = createHmac("sha256", secret).update(body, "utf8").digest("hex");
  return `sha256=${hex}`;
}

describe("verifyWebhookSignature", () => {
  it("accepts a correctly signed body", () => {
    expect(verifyWebhookSignature(BODY, sign(BODY), SECRET)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const signature = sign(BODY);
    const tampered = JSON.stringify({ action: "closed", number: 1 });
    expect(verifyWebhookSignature(tampered, signature, SECRET)).toBe(false);
  });

  it("rejects when the secret differs", () => {
    expect(verifyWebhookSignature(BODY, sign(BODY, "other-secret"), SECRET)).toBe(false);
  });

  it("rejects a missing header", () => {
    expect(verifyWebhookSignature(BODY, null, SECRET)).toBe(false);
    expect(verifyWebhookSignature(BODY, undefined, SECRET)).toBe(false);
  });

  it("rejects malformed header shapes", () => {
    expect(verifyWebhookSignature(BODY, "sha1=deadbeef", SECRET)).toBe(false);
    expect(verifyWebhookSignature(BODY, "sha256=", SECRET)).toBe(false);
    expect(verifyWebhookSignature(BODY, "garbage", SECRET)).toBe(false);
  });

  it("does not throw on length-mismatched digests (timingSafeEqual guard)", () => {
    expect(() =>
      verifyWebhookSignature(BODY, "sha256=abc", SECRET),
    ).not.toThrow();
    expect(verifyWebhookSignature(BODY, "sha256=abc", SECRET)).toBe(false);
  });

  it("rejects an empty secret (no accidental accept-everything)", () => {
    expect(verifyWebhookSignature(BODY, sign(BODY, ""), "")).toBe(false);
  });
});