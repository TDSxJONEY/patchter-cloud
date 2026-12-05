/** Tier-aware daily cap: the free/BYOK boundary IS the product model (it
 *  replaces the old "one cap per repo" rule), so every edge of it is pinned
 *  here. Pure function — no DB, no secrets. */
import { describe, expect, it } from "vitest";

import {
  BYOK_DAILY_CAP_CEILING,
  DEFAULT_DAILY_CAP,
  FREE_TIER_DAILY_CAP,
  MIN_DAILY_CAP,
  effectiveDailyCap,
} from "./quota";

describe("effectiveDailyCap — free hosted tier (no stored LlmKey)", () => {
  it("is a flat 10 per installation per day", () => {
    expect(FREE_TIER_DAILY_CAP).toBe(10);
    expect(effectiveDailyCap(false, DEFAULT_DAILY_CAP)).toBe(FREE_TIER_DAILY_CAP);
  });

  it("ignores the repo cap entirely, even a generous one", () => {
    // the hosted keys are a shared resource: a repo asking for 500 must not
    // spend Patchter's budget
    expect(effectiveDailyCap(false, 100)).toBe(FREE_TIER_DAILY_CAP);
    expect(effectiveDailyCap(false, 500)).toBe(FREE_TIER_DAILY_CAP);
  });

  it("cannot be lowered by a tiny repo cap either", () => {
    expect(effectiveDailyCap(false, 1)).toBe(FREE_TIER_DAILY_CAP);
  });
});

describe("effectiveDailyCap — BYOK (a stored LlmKey exists)", () => {
  it("honours a repo cap below the ceiling", () => {
    expect(effectiveDailyCap(true, MIN_DAILY_CAP)).toBe(MIN_DAILY_CAP);
    expect(effectiveDailyCap(true, DEFAULT_DAILY_CAP)).toBe(DEFAULT_DAILY_CAP);
    expect(effectiveDailyCap(true, 99)).toBe(99);
  });

  it("clamps at the ceiling on both sides of it", () => {
    expect(effectiveDailyCap(true, 100)).toBe(BYOK_DAILY_CAP_CEILING);
    expect(effectiveDailyCap(true, 101)).toBe(BYOK_DAILY_CAP_CEILING);
    expect(effectiveDailyCap(true, 500)).toBe(BYOK_DAILY_CAP_CEILING);
  });

  it("never exceeds the ceiling for any input", () => {
    for (const cap of [1, 10, 50, 100, 101, 500, 1000]) {
      expect(effectiveDailyCap(true, cap)).toBeLessThanOrEqual(BYOK_DAILY_CAP_CEILING);
    }
  });

  it("keeps the schema default inside the editable BYOK range", () => {
    expect(DEFAULT_DAILY_CAP).toBeGreaterThanOrEqual(MIN_DAILY_CAP);
    expect(DEFAULT_DAILY_CAP).toBeLessThanOrEqual(BYOK_DAILY_CAP_CEILING);
  });
});

describe("the tier boundary", () => {
  it("BYOK at the floor still beats free tier (upgrade, never a downgrade)", () => {
    expect(effectiveDailyCap(true, MIN_DAILY_CAP)).toBeGreaterThanOrEqual(
      FREE_TIER_DAILY_CAP,
    );
  });

  it("flips on key presence alone, with the repo cap unchanged", () => {
    expect(effectiveDailyCap(false, 50)).toBe(FREE_TIER_DAILY_CAP);
    expect(effectiveDailyCap(true, 50)).toBe(50);
  });
});