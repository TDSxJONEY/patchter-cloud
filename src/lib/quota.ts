/** Daily quota enforcement (pre-dispatch).
 *
 * The ONLY cost question that matters before spending money on an LLM call:
 * "has this installation already used today's reviews?" Checked in the webhook
 * BEFORE dispatch so a capped install never burns compute or tokens.
 */

import { prisma } from "./db";

export const DEFAULT_DAILY_CAP = 50;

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