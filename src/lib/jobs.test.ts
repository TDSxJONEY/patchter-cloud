/** Job capability-token tests — the security core of the loop. */
import { describe, expect, it } from "vitest";

import { parseBearer, signJobToken, verifyJobToken, verifyRunnerSecret } from "./jobs";

describe("signJobToken / verifyJobToken", () => {
  const jobId = "clh1abc123";
  const futureExp = Math.floor(Date.now() / 1000) + 600;
  const pastExp = Math.floor(Date.now() / 1000) - 10;

  it("round-trips a correct credential", () => {
    const token = signJobToken(jobId, futureExp);
    expect(verifyJobToken(jobId, String(futureExp), token)).toBe(true);
  });

  it("rejects a token minted for a different job", () => {
    const token = signJobToken("other-job", futureExp);
    expect(verifyJobToken(jobId, String(futureExp), token)).toBe(false);
  });

  it("rejects an expired expiry", () => {
    const token = signJobToken(jobId, pastExp);
    expect(verifyJobToken(jobId, String(pastExp), token)).toBe(false);
  });

  it("rejects a tampered token without throwing", () => {
    const token = signJobToken(jobId, futureExp);
    expect(() =>
      verifyJobToken(jobId, String(futureExp), token.slice(0, -3) + "xxx"),
    ).not.toThrow();
    expect(verifyJobToken(jobId, String(futureExp), token.slice(0, -3) + "xxx")).toBe(false);
  });

  it("rejects a length-mismatched token without throwing", () => {
    const token = signJobToken(jobId, futureExp);
    expect(verifyJobToken(jobId, String(futureExp), "short")).toBe(false);
    expect(token.length).toBeGreaterThan(10);
  });
});

describe("parseBearer", () => {
  it("parses a well-formed credential", () => {
    expect(parseBearer("Bearer job.exp.tok")).toEqual({
      jobId: "job",
      exp: "exp",
      token: "tok",
    });
  });

  it("returns null for wrong scheme or malformed parts", () => {
    expect(parseBearer("Basic abc")).toBeNull();
    expect(parseBearer(null)).toBeNull();
    expect(parseBearer("Bearer job.exp")).toBeNull();
    expect(parseBearer("Bearer .exp.tok")).toBeNull();
  });
});

describe("verifyRunnerSecret", () => {
  it("accepts the configured secret", () => {
    expect(verifyRunnerSecret("test-runner-secret-for-vitest")).toBe(true);
  });
  it("rejects anything else, including length-mismatched input", () => {
    expect(verifyRunnerSecret("wrong")).toBe(false);
    expect(verifyRunnerSecret("test-runner-secret-for-vitestx")).toBe(false);
  });
});