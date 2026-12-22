/** Dashboard read models. Server components only — these never ship to the client. */

import { prisma } from "./db";
import { requireUser } from "./access";
import { DEFAULT_DAILY_CAP, effectiveDailyCap } from "./quota";
import { matchesReviewFilter } from "./trigger-label";

export type DashboardReview = {
  id: string;
  status: string;
  repoFullName: string;
  prNumber: number;
  prTitle: string;
  findingsCount: number;
  tokens: number;
  provider: string | null;
  trigger: string; // "pr" | "comment"
  mode: string; // "review" | "ask" | "diagram"
  finishedAt: Date | null;
  createdAt: Date;
};

export async function listInstallationsWithRepos() {
  const user = await requireUser();
  return prisma.installation.findMany({
    where: { users: { some: { id: user.id } } },
    include: {
      repos: {
        include: { _count: { select: { pullRequests: true } } },
        orderBy: { fullName: "asc" },
      },
    },
    orderBy: { accountLogin: "asc" },
  });
}

export type ReviewQuery = {
  /** free-text match against repo full name and PR title */
  q?: string;
  trigger?: string;
  mode?: string;
};

export async function listReviews(
  take = 50,
  query: ReviewQuery = {},
): Promise<DashboardReview[]> {
  const user = await requireUser();
  const reviews = await prisma.review.findMany({
    where: { pr: { repo: { installation: { users: { some: { id: user.id } } } } } },
    take,
    orderBy: { createdAt: "desc" },
    include: {
      pr: {
        include: { repo: true },
      },
    },
  });
  const needle = query.q?.trim().toLowerCase() ?? "";
  return reviews
    .map((review) => ({
      id: review.id,
      status: review.status,
      repoFullName: review.pr.repo.fullName,
      prNumber: review.pr.number,
      prTitle: review.pr.title,
      findingsCount: Array.isArray(review.findings)
        ? (review.findings as unknown[]).length
        : 0,
      tokens: review.tokens,
      provider: review.provider,
      trigger: review.trigger,
      mode: review.mode,
      finishedAt: review.finishedAt,
      createdAt: review.createdAt,
    }))
    // Filter AFTER the slice: Prisma can `take` but had no way to express this
    // predicate in SQL, and the list is always small (one account's runs). The
    // page discloses the cap, so a filtered view never silently looks complete.
    // trigger/mode uses the shared predicate from trigger-label so the pill row
    // and the result set can never disagree about what a filter means.
    .filter((review) => {
      if (!matchesReviewFilter(review, { trigger: query.trigger, mode: query.mode })) {
        return false;
      }
      if (
        needle &&
        !review.repoFullName.toLowerCase().includes(needle) &&
        !review.prTitle.toLowerCase().includes(needle)
      ) {
        return false;
      }
      return true;
    });
}

/** Uncounted totals for the Run History stat strip. The M2 council found the
 *  strip was summing a capped `listReviews(100)` slice, so past 100 runs the
 *  numbers understated the truth with no disclosure. These are aggregates over
 *  ALL rows, so the strip is right regardless of the table's page size.
 *
 *  Findings is a Json column, so the element count needs raw SQL: counting rows
 *  with a non-null findings column would report "8" for a page where most runs
 *  produced none, which is exactly the kind of number the data-state critic
 *  exists to catch. The CASE guards against a non-array payload. */
export async function getReviewTotals(): Promise<{
  totalRuns: number;
  totalTokens: number;
  totalFindings: number;
  prRuns: number;
  commandRuns: number;
}> {
  const user = await requireUser();
  const [runs, tokens, prRuns, findings] = await Promise.all([
    prisma.review.count({
      where: { pr: { repo: { installation: { users: { some: { id: user.id } } } } } },
    }),
    prisma.review.aggregate({
      where: { pr: { repo: { installation: { users: { some: { id: user.id } } } } } },
      _sum: { tokens: true },
    }),
    prisma.review.count({
      where: {
        trigger: "pr",
        pr: { repo: { installation: { users: { some: { id: user.id } } } } },
      },
    }),
    prisma.$queryRaw<{ total: number }[]>`
      SELECT COALESCE(
        SUM(CASE WHEN jsonb_typeof(findings) = 'array' THEN jsonb_array_length(findings) ELSE 0 END),
        0
      )::int AS total
      FROM "Review" review
      JOIN "PullRequest" pr ON pr.id = review."prId"
      JOIN "Repo" repo ON repo.id = pr."repoId"
      JOIN "_InstallationToUser" membership ON membership."A" = repo."installationId"
      WHERE membership."B" = ${user.id}
    `,
  ]);
  return {
    totalRuns: runs,
    totalTokens: tokens._sum.tokens ?? 0,
    totalFindings: Number(findings[0]?.total ?? 0),
    prRuns,
    commandRuns: runs - prRuns,
  };
}

export async function getReviewDetail(id: string) {
  const user = await requireUser();
  const review = await prisma.review.findFirst({
    where: {
      id,
      pr: { repo: { installation: { users: { some: { id: user.id } } } } },
    },
    include: {
      pr: { include: { repo: { include: { installation: true } } } },
    },
  });
  if (!review) return null;
  const job = review.jobId
    ? await prisma.job.findUnique({ where: { id: review.jobId } })
    : null;
  return { ...review, job };
}

export async function getDashboardCounts() {
  const user = await requireUser();
  const today = new Date(new Date().toISOString().slice(0, 10));
  const [installations, repos, activeRepos, reviews, findings, todayUsage, tiers] =
    await Promise.all([
      prisma.installation.count({ where: { users: { some: { id: user.id } } } }),
      prisma.repo.count({ where: { installation: { users: { some: { id: user.id } } } } }),
      // "Active repos" means enabled: a paused repo is not being reviewed, so
      // counting it as watched overstated the KPI the Overview leads with.
      prisma.repo.count({
        where: { enabled: true, installation: { users: { some: { id: user.id } } } },
      }),
      prisma.review.count({
        where: { pr: { repo: { installation: { users: { some: { id: user.id } } } } } },
      }),
      prisma.usageEvent.aggregate({
        where: { installation: { users: { some: { id: user.id } } } },
        _sum: { reviews: true, tokens: true },
      }),
      prisma.usageEvent.aggregate({
        where: { date: today, installation: { users: { some: { id: user.id } } } },
        _sum: { reviews: true },
      }),
      // Tier evidence: does ANY installation carry its own key? That single
      // bit decides whether the Overview quotes the free cap or the BYOK cap.
      prisma.installation.findMany({
        where: { users: { some: { id: user.id } } },
        select: {
          repos: { select: { dailyCap: true } },
          _count: { select: { llmKeys: true } },
        },
      }),
    ]);

  // todayReviews aggregates EVERY installation's usage row, so the cap beside
  // it must aggregate too — or three installs at 3/10 each would read "9 of 10"
  // and paint a near-cap bar while each install is well under its own limit.
  // The dispatch check (/cap) stays per installation in webhooks.ts; this is
  // the account-wide roll-up the Overview quotes, and the caption says the cap
  // is "per installation daily" so the arithmetic stays explainable.
  const todayReviews = todayUsage._sum.reviews ?? 0;
  const byok = tiers.some((installation) => installation._count.llmKeys > 0);
  const repoCaps = tiers.flatMap((installation) =>
    installation.repos.map((repo) => repo.dailyCap),
  );
  const perInstallationCap = byok
    ? effectiveDailyCap(true, repoCaps.length ? Math.max(...repoCaps) : DEFAULT_DAILY_CAP)
    : effectiveDailyCap(false, DEFAULT_DAILY_CAP);
  const effectiveCap = perInstallationCap * Math.max(installations, 1);

  return {
    installations,
    repos,
    activeRepos,
    reviews,
    todayReviews,
    totalReviews: findings._sum.reviews ?? 0,
    totalTokens: findings._sum.tokens ?? 0,
    // What the "Reviews today" KPI card renders: usage, the cap in force, and
    // which tier that cap came from (drives the BYOK upsell inside the card).
    quota: {
      todayReviews,
      effectiveCap,
      tier: byok ? ("byok" as const) : ("free" as const),
    },
  };
}

/** How many failed/blocked jobs exist in total? listRecentFailures caps the
 *  list, so the Overview needs the full count to disclose that cap honestly. */
export async function countRecentFailures(): Promise<number> {
  const user = await requireUser();
  return prisma.job.count({
    where: { status: "failed", installation: { users: { some: { id: user.id } } } },
  });
}

/** One installation's quota state for the Settings page: which tier it is on,
 *  what cap that tier actually applies, and today's usage against it.
 *
 *  This exists because the old "Daily caps" card read repo.dailyCap straight
 *  off the row — so a free-tier installation whose repo said 50 displayed
 *  "50 reviews/day" while the enforcer allowed 10. The number shown and the
 *  number applied must come from the same place. */
export async function getQuotaStatus(installationId: string): Promise<{
  tier: "free" | "byok";
  /** per-installation cap the tier actually applies TODAY */
  effectiveCap: number;
  used: number;
  remaining: number;
  resetsAt: string;
  repos: Array<{ id: string; fullName: string; dailyCap: number; enabled: boolean }>;
}> {
  const user = await requireUser();
  const today = new Date(new Date().toISOString().slice(0, 10));
  const [keyCount, repos, usage] = await Promise.all([
    prisma.llmKey.count({
      where: { installationId, installation: { users: { some: { id: user.id } } } },
    }),
    prisma.repo.findMany({
      where: { installationId, installation: { users: { some: { id: user.id } } } },
      select: { id: true, fullName: true, dailyCap: true, enabled: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.usageEvent.aggregate({
      where: { installationId, date: today, installation: { users: { some: { id: user.id } } } },
      _sum: { reviews: true },
    }),
  ]);
  const tier = keyCount > 0 ? "byok" : "free";
  const repoCaps = repos.map((repo) => repo.dailyCap);
  const effectiveCap = effectiveDailyCap(
    tier === "byok",
    repoCaps.length ? Math.max(...repoCaps) : DEFAULT_DAILY_CAP,
  );
  const used = usage._sum.reviews ?? 0;
  return {
    tier,
    effectiveCap,
    used,
    remaining: Math.max(0, effectiveCap - used),
    // UsageEvent is a @db.Date stamped in UTC and quota.ts slices UTC days, so
    // the boundary is midnight UTC — stating it keeps the card honest
    resetsAt: "00:00 UTC",
    repos,
  };
}

/** Blocked/failed jobs with their reasons — the failure-surfacing feed.
 * Each row is enriched with its review id (Review.jobId is an optional unique
 * back-pointer) so the dashboard can link straight to the failed run's detail
 * instead of dead-ending the user on a bare error line. */
export async function listRecentFailures(take = 10) {
  const user = await requireUser();
  const jobs = await prisma.job.findMany({
    where: { status: "failed", installation: { users: { some: { id: user.id } } } },
    take,
    orderBy: { updatedAt: "desc" },
    include: { installation: true },
  });
  const reviews = await prisma.review.findMany({
    where: { jobId: { in: jobs.map((job) => job.id) } },
    select: { jobId: true, id: true },
  });
  const reviewIdByJob = new Map(
    reviews.map((review) => [review.jobId as string, review.id]),
  );
  return jobs.map((job) => ({ ...job, reviewId: reviewIdByJob.get(job.id) ?? null }));
}
