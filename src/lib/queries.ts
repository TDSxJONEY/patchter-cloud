/** Dashboard read models. Server components only — these never ship to the client. */

import { prisma } from "./db";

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
  return prisma.installation.findMany({
    include: {
      repos: {
        include: { _count: { select: { pullRequests: true } } },
        orderBy: { fullName: "asc" },
      },
    },
    orderBy: { accountLogin: "asc" },
  });
}

export async function listReviews(take = 50): Promise<DashboardReview[]> {
  const reviews = await prisma.review.findMany({
    take,
    orderBy: { createdAt: "desc" },
    include: {
      pr: {
        include: { repo: true },
      },
    },
  });
  return reviews.map((review) => ({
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
  }));
}

export async function getReviewDetail(id: string) {
  const review = await prisma.review.findUnique({
    where: { id },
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
  const today = new Date(new Date().toISOString().slice(0, 10));
  const [installations, repos, reviews, findings, todayUsage] = await Promise.all([
    prisma.installation.count(),
    prisma.repo.count(),
    prisma.review.count(),
    prisma.usageEvent.aggregate({ _sum: { reviews: true, tokens: true } }),
    prisma.usageEvent.aggregate({
      where: { date: today },
      _sum: { reviews: true },
    }),
  ]);
  return {
    installations,
    repos,
    reviews,
    todayReviews: todayUsage._sum.reviews ?? 0,
    totalReviews: findings._sum.reviews ?? 0,
    totalTokens: findings._sum.tokens ?? 0,
  };
}

/** Blocked/failed jobs with their reasons — the failure-surfacing feed.
 * Each row is enriched with its review id (Review.jobId is an optional unique
 * back-pointer) so the dashboard can link straight to the failed run's detail
 * instead of dead-ending the user on a bare error line. */
export async function listRecentFailures(take = 10) {
  const jobs = await prisma.job.findMany({
    where: { status: "failed" },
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