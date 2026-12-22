/** Daily quota enforcement (pre-dispatch).
 *
 * The ONLY cost question that matters before spending money on an LLM call:
 * "has this installation already used today's reviews?" Checked in the webhook
 * BEFORE dispatch so a capped install never burns compute or tokens.
 *
 * Tier model (this is what fixes the onboarding contradiction): Patchter runs
 * on its own hosted keys (the `beta-env` fallback in byok.ts) at a flat
 * FREE_TIER_DAILY_CAP per installation per day — hosted runs ARE
 * dispatch-capable today, so BYOK is an optional upgrade, never a gate. A
 * stored LlmKey lifts the installation onto its repo's own `dailyCap`,
 * bounded by the BYOK ceiling.
 */

import { prisma } from "./db";

/** Default per-repo cap for an installation that never customised it. */
export const DEFAULT_DAILY_CAP = 50;

/** Reviews per installation per day on the free hosted tier. */
export const FREE_TIER_DAILY_CAP = 10;

/** Ceiling on a BYOK repo's dailyCap — the "up to 50–100" promise we can keep. */
export const BYOK_DAILY_CAP_CEILING = 100;

/** Lowest cap the repo-rules editor may set: the free tier's ceiling, so a
 *  BYOK install can never be configured below what free tier already grants. */
export const MIN_DAILY_CAP = 10;

/** Tier-aware daily cap, pure so the boundary can be unit-tested without a DB.
 *
 *  Free hosted tier: a flat 10 per installation per day — `repoDailyCap` is
 *  ignored, because the hosted keys are a shared, cost-capped resource. A
 *  stored LlmKey (BYOK) unlocks the repo's own cap, clamped to the ceiling. */
export function effectiveDailyCap(
  installationHasKey: boolean,
  repoDailyCap: number,
): number {
  return installationHasKey
    ? Math.min(repoDailyCap, BYOK_DAILY_CAP_CEILING)
    : FREE_TIER_DAILY_CAP;
}

function today(): Date {
  return new Date(new Date().toISOString().slice(0, 10));
}

export async function checkDailyQuota(
  installationId: string,
  dailyCap: number,
): Promise<{ allowed: boolean; used: number; cap: number }> {
  const usage = await prisma.usageEvent.aggregate({
    where: { installationId, date: today() },
    _sum: { reviews: true },
  });
  const used = usage._sum.reviews ?? 0;
  return { allowed: used < dailyCap, used, cap: dailyCap };
}

/** Reserve one review slot atomically before dispatching compute. */
export async function reserveDailyQuota(
  installationId: string,
  dailyCap: number,
): Promise<{ allowed: boolean; used: number; cap: number }> {
  const date = today();
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ reviews: number }[]>`
      SELECT "reviews"
      FROM "UsageEvent"
      WHERE "installationId" = ${installationId} AND "date" = ${date}
      FOR UPDATE
    `;
    const used = Number(rows[0]?.reviews ?? 0);
    if (used >= dailyCap) return { allowed: false, used, cap: dailyCap };

    if (rows.length === 0) {
      await tx.usageEvent.create({ data: { installationId, date, reviews: 1 } });
    } else {
      await tx.usageEvent.update({
        where: { installationId_date: { installationId, date } },
        data: { reviews: { increment: 1 } },
      });
    }
    return { allowed: true, used: used + 1, cap: dailyCap };
  });
}
