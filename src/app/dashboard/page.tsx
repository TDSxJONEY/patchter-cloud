/** Focused Overview: what happened, and what to do next.
 *
 *  The old page tried to be the whole product on one screen — a "Finish setup"
 *  nag demanding BYOK, a duplicate full-width quota gauge, and the repository
 *  table with its rules sheet. All three are gone: the nag contradicted the
 *  free tier (hosted keys already dispatch), the gauge duplicated card 1's
 *  progress bar, and repository management now belongs to
 *  /dashboard/repositories. What is left is a four-KPI read of today over a
 *  two-column activity feed, with exactly one call to action per state.
 */

import Link from "next/link";
import {
  getDashboardCounts,
  listInstallationsWithRepos,
  listRecentFailures,
  listReviews,
} from "@/lib/queries";
import { jobLabel, runTypeLabel } from "@/lib/trigger-label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Progress } from "@/components/ui/progress";
import { CommandChip } from "@/components/command-chip";
import { cn } from "@/lib/utils";
import { FirstReviewCard } from "./first-review-card";

function relativeTime(date: Date | null): string {
  if (!date) return "—";
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function DashboardPage() {
  const [counts, installations, recentReviews, failures] = await Promise.all([
    getDashboardCounts(),
    listInstallationsWithRepos(),
    listReviews(8),
    listRecentFailures(6),
  ]);

  const { todayReviews, effectiveCap, tier } = counts.quota;
  const quotaPct =
    effectiveCap > 0 ? Math.min(100, Math.round((todayReviews / effectiveCap) * 100)) : 0;
  const quotaWarn = quotaPct > 80;
  const firstRun = installations.length > 0 && counts.reviews === 0;
  // First repo to point a brand-new install at — its own PR list, never a
  // hardcoded repository.
  const firstRepo = installations[0]?.repos[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Overview</h1>
        <p className="mt-1 text-sm text-muted">
          Agent activity across your GitHub installations.
        </p>
      </div>

      {firstRun ? <FirstReviewCard repoFullName={firstRepo?.fullName ?? null} /> : null}

      {/* KPI row: 1 / 2 / 4 up, so a 900px half-screen lands on a clean 2x2
          instead of four squeezed columns. Card 1 carries the tier bar. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="px-5 py-4">
            <p className="text-sm text-muted">Reviews today</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {todayReviews}{" "}
              <span className="text-base font-medium text-muted">of {effectiveCap}</span>
            </p>
            <Progress
              value={quotaPct}
              className={cn(
                "mt-3",
                // above 80% the fill AND its track go rose: a warning fill left
                // sitting in the accent-orange track reads as two different bars
                quotaWarn &&
                  "[&]:bg-rose-500/20 [&_[data-slot=progress-indicator]]:bg-rose-500",
              )}
            />
            {tier === "free" ? (
              <p className="mt-2 text-xs text-muted">
                Free tier: 10 reviews per installation daily.{" "}
                <Link href="/dashboard/settings" className="text-accent hover:underline">
                  Add your own key for higher limits
                </Link>
              </p>
            ) : (
              <p className="mt-2 text-xs text-muted">
                Your own keys: up to {effectiveCap} reviews per installation daily. Resets at
                00:00 UTC.
              </p>
            )}
          </CardContent>
        </Card>
        <KpiCard
          label="Total runs"
          value={counts.reviews.toLocaleString()}
          sub="every review, answer, and diagram"
        />
        <KpiCard
          label="Tokens used"
          value={counts.totalTokens.toLocaleString()}
          sub="spent on LLM calls, all time"
        />
        <KpiCard
          label="Active repos"
          value={counts.activeRepos.toLocaleString()}
          sub={`${counts.activeRepos} of ${counts.repos} synced repos enabled`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: recent activity — every run one hop from its detail page. */}
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
            <CardTitle className="text-sm">Recent activity</CardTitle>
            <Link href="/dashboard/reviews" className="text-xs text-accent hover:underline">
              View all
            </Link>
          </CardHeader>
          {recentReviews.length === 0 ? (
            <CardContent className="px-5 py-5">
              <p className="text-sm">No runs yet.</p>
              <p className="mt-1 text-sm text-muted">
                Open a pull request on a watched repository, or comment a command below in any
                PR thread — Patchter answers in the same thread.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {firstRepo ? (
                  <a
                    href={`https://github.com/${firstRepo.fullName}/pulls`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-accent hover:underline"
                  >
                    Open pull requests for {firstRepo.fullName}
                  </a>
                ) : null}
                <CommandChip command="@patchter review" />
                <CommandChip command="@patchter ask" />
              </div>
            </CardContent>
          ) : (
            <ul className="divide-y divide-border">
              {recentReviews.map((review) => (
                <li key={review.id}>
                  <Link
                    href={`/dashboard/reviews/${review.id}`}
                    className="flex items-center gap-3 px-5 py-2.5 text-sm transition-colors hover:bg-surface-raised"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">
                        {review.repoFullName}#{review.prNumber}
                      </span>{" "}
                      <span className="text-muted">
                        {runTypeLabel(review.trigger, review.mode)}
                      </span>
                    </span>
                    <StatusBadge status={review.status} />
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {review.tokens.toLocaleString()}
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {relativeTime(review.finishedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Right: what to fix, plus the commands that cause it. */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Blocked & failed runs</CardTitle>
            </CardHeader>
            {failures.length === 0 ? (
              <CardContent className="px-5 py-4">
                <p className="text-sm text-muted">
                  Nothing blocked right now. A run that is paused, over its daily cap, or
                  missing a key is reported here with the reason.
                </p>
              </CardContent>
            ) : (
              <ul className="divide-y divide-border">
                {failures.map((job) => (
                  <li key={job.id} className="px-5 py-2.5 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate">
                        {/* jobLabel keeps the shared run vocabulary; the row links
                            to the run's detail so a failure never dead-ends */}
                        {job.reviewId ? (
                          <Link
                            href={`/dashboard/reviews/${job.reviewId}`}
                            className="font-medium text-accent hover:underline"
                          >
                            {job.repoFullName}#{job.prNumber}
                          </Link>
                        ) : (
                          <span className="font-medium">
                            {job.repoFullName}#{job.prNumber}
                          </span>
                        )}{" "}
                        <span className="text-muted">{jobLabel(job.event, job.mode)}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted">
                        {relativeTime(job.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-rose-400">{job.error ?? "failed"}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">PR commands</CardTitle>
            </CardHeader>
            <CardContent className="px-5 py-4">
              <div className="flex flex-wrap gap-2">
                <CommandChip command="@patchter review" />
                <CommandChip command="@patchter diagram" />
                <CommandChip command="@patchter ask" />
              </div>
              <p className="mt-3 text-xs text-muted">
                Click a command to copy it, then paste it as a comment in any pull-request
                thread on a watched repository.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="px-5 py-4">
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
        <p className="mt-0.5 text-xs text-muted">{sub}</p>
      </CardContent>
    </Card>
  );
}