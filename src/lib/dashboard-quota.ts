import { DEFAULT_DAILY_CAP, effectiveDailyCap } from "./quota";

type InstallationCaps = {
  repos: Array<{ dailyCap: number }>;
  _count: { llmKeys: number };
};

export function dashboardQuotaLimit(installations: InstallationCaps[]): {
  effectiveCap: number | null;
  tier: "free" | "byok" | "mixed";
} {
  if (installations.length === 0) return { effectiveCap: null, tier: "mixed" };

  const tiers = installations.map((installation) =>
    installation._count.llmKeys > 0 ? "byok" as const : "free" as const,
  );
  const tier = tiers.every((value) => value === tiers[0]) ? tiers[0] : "mixed";
  const caps = installations.map((installation, index) => {
    const repoCaps = installation.repos.length > 0
      ? installation.repos.map((repo) => repo.dailyCap)
      : [DEFAULT_DAILY_CAP];
    return repoCaps.map((cap) => effectiveDailyCap(tiers[index] === "byok", cap));
  });
  const first = caps[0][0];
  const exact = caps.every((repoCaps) => repoCaps.every((cap) => cap === first));
  return {
    effectiveCap: exact ? first * installations.length : null,
    tier,
  };
}
