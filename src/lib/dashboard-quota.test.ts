import { describe, expect, it } from "vitest";
import { dashboardQuotaLimit } from "./dashboard-quota";

describe("overview quota limit", () => {
  const installation = (keys: number, ...caps: number[]) => ({
    _count: { llmKeys: keys }, repos: caps.map((dailyCap) => ({ dailyCap })),
  });

  it("shows the exact shared hosted limit for two hosted installations", () => {
    expect(dashboardQuotaLimit([installation(0, 50), installation(0, 100)]))
      .toEqual({ effectiveCap: 20, tier: "free" });
  });

  it("does not multiply a BYOK cap across a hosted installation", () => {
    expect(dashboardQuotaLimit([installation(1, 50), installation(0, 50)]))
      .toEqual({ effectiveCap: null, tier: "mixed" });
  });

  it("does not imply one exact cap for repositories with different BYOK limits", () => {
    expect(dashboardQuotaLimit([installation(1, 20, 50)]))
      .toEqual({ effectiveCap: null, tier: "byok" });
  });

  it("sums matching BYOK limits across installations", () => {
    expect(dashboardQuotaLimit([installation(1, 50), installation(1, 50)]))
      .toEqual({ effectiveCap: 100, tier: "byok" });
  });
});
