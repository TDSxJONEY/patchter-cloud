/** Overview: what Patchter did today, what needs attention, what to do next.
 *
 *  Four numbers, one attention list, one run list, one command row — a
 *  single column that answers the three questions the console exists for
 *  without the old KPI grid, duplicate quota gauge or repository table.
 *  The page title lives in the shell header, so nothing is repeated here.
 */

import Link from "next/link";
import {
  countRecentFailures,
  getDashboardCounts,
  listInstallationsWithRepos,
  listRecentFailures,
  listReviews,
} from "@/lib/queries";
import { jobLabel, runTypeLabel } from "@/lib/trigger-label";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { CommandChip } from "@/components/command-chip";
import { StatStrip, type StatStripStat } from "@/components/patchter/stat-strip";
import { QuotaMeter } from "@/components/patchter/quota-meter";
import { RunRef } from "@/components/patchter/run-ref";
import { EmptyState } from "@/components/patchter/empty-state";
import { FirstReviewCard } from "./first-review-card";

/** Relative time for the When cell and the attention rows. An unfinished run
 *  has no finishedAt, so it falls back to createdAt — otherwise a queued row
 *  renders "—" here while the Runs page shows it as "2h ago", the same row on
 *  two screens disagreeing about when a run happened. */
function relativeTime(review: { finishedAt?: Date | null; createdAt?: Date; updatedAt?: Date }): string {
  const date = review.finishedAt ?? review.updatedAt ?? review.createdAt ?? null;
  if (!date) return "—";
  // floor, not round: Math.round ages a 90-second-old run to "2m ago"
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Exact instant behind the relative label, in UTC because the quota day and
 *  every usage row are UTC. */
function exactTime(review: { finishedAt?: Date | null; createdAt?: Date; updatedAt?: Date }): string {
  const date = review.finishedAt ?? review.updatedAt ?? review.createdAt;
  if (!date) return "unknown time";
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export default async function DashboardPage() {
  const [counts, installations, recentReviews, failures, totalFailures] = await Promise.all([
    getDashboardCounts(),
    listInstallationsWithRepos(),
    listReviews(10),
    listRecentFailures(6),
    countRecentFailures(),
  ]);

  const { todayReviews, effectiveCap, tier } = counts.quota;
  const firstRun = installations.length > 0 && counts.reviews === 0;
  // First repo to point a brand-new install at — its own PR list, never a
  // hardcoded repository.
  const firstRepo = installations[0]?.repos[0] ?? null;

  // Captions carry the limit, never a restatement of the label: "4 of 10"
  // under "Reviews today" is information, "reviews used today" is echo.
  const stats: StatStripStat[] = [
    {
      label: "Reviews today",
      value: todayReviews.toLocaleString(),
      caption: effectiveCap === null ? "used across installations" : `of ${effectiveCap.toLocaleString()}`,
      meter: (
        <div className="space-y-1.5">
          {effectiveCap !== null && tier !== "mixed" ? (
            <QuotaMeter used={todayReviews} limit={effectiveCap} tier={tier} />
          ) : (
            <Link href="/dashboard/settings#usage-quotas" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
              View limits for each installation
            </Link>
          )}
          {tier === "free" ? (
            <Link
              href="/dashboard/settings"
              className="block text-xs leading-4 text-muted-foreground transition-colors duration-120 hover:text-foreground hover:underline"
            >
              Add your own key for higher limits
            </Link>
          ) : null}
        </div>
      ),
    },
    { label: "Runs", value: counts.totalReviews.toLocaleString() },
    { label: "Tokens, all time", value: counts.totalTokens.toLocaleString() },
    {
      label: "Active repos",
      value: counts.activeRepos.toLocaleString(),
      caption: `of ${counts.repos.toLocaleString()}`,
    },
  ];

  return (
    <div className="max-w-[1200px] space-y-8">
      {firstRun ? (
        <FirstReviewCard
          repoFullName={firstRepo?.fullName ?? null}
          activeRepos={counts.activeRepos}
        />
      ) : null}

      <StatStrip stats={stats} />

      {/* Hidden when empty: a "nothing needs attention" panel is dead weight
          above the run list, and its absence is the good news. */}
      {failures.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xs font-medium leading-4 text-faint">Needs attention</h2>
            <span className="text-xs leading-4 tabular-nums text-faint">
              {totalFailures.toLocaleString()} failed
            </span>
          </div>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {failures.map((job) => {
              // The row links to the run's detail so a failure never dead-ends;
              // a job with no review yet has nowhere to link, so it stays plain
              // text rather than pointing at a run that does not exist.
              const row = (
                <>
                  <span
                    className="shrink-0 font-mono text-xs leading-4 text-foreground"
                    title={`${job.repoFullName}#${job.prNumber}`}
                  >
                    {job.repoFullName}#{job.prNumber}
                  </span>
                  <span className="hidden shrink-0 text-xs leading-4 text-muted-foreground sm:inline">
                    {jobLabel(job.event, job.mode)}
                  </span>
                  {/* one line, full text on hover: a blocked reason is a
                      sentence the user needs to read, not a column to widen */}
                  <span
                    className="min-w-0 flex-1 truncate text-xs leading-4 text-destructive"
                    title={job.error ?? "failed"}
                  >
                    {job.error ?? "failed"}
                  </span>
                  <span
                    className="shrink-0 text-xs leading-4 tabular-nums text-muted-foreground"
                    title={exactTime(job)}
                  >
                    {relativeTime(job)}
                  </span>
                </>
              );
              return (
                <li key={job.id}>
                  {job.reviewId ? (
                    <Link
                      href={`/dashboard/reviews/${job.reviewId}`}
                      className="flex h-12 items-center gap-3 px-4 transition-colors duration-120 hover:bg-muted/50"
                    >
                      {row}
                    </Link>
                  ) : (
                    <div className="flex h-12 items-center gap-3 px-4">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xs font-medium leading-4 text-faint">Recent runs</h2>
          <Link
            href="/dashboard/reviews"
            className="text-xs leading-4 text-muted-foreground transition-colors duration-120 hover:text-foreground hover:underline"
          >
            View all
          </Link>
        </div>
        {recentReviews.length === 0 ? (
          <div className="rounded-lg border border-border">
            <EmptyState
              title="No runs yet. Open a pull request on a watched repository, or comment @patchter review in any PR thread."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/repositories">Choose repositories</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {recentReviews.map((review) => (
              <li key={review.id}>
                {/* Whole row opens the run: RunRef renders without an href here
                    so the row is one keyboard-reachable target, not a link
                    nested inside a link. */}
                <Link
                  href={`/dashboard/reviews/${review.id}`}
                  className="flex h-12 items-center gap-3 px-4 transition-colors duration-120 hover:bg-muted/50"
                >
                  <StatusBadge status={review.status} />
                  <RunRef
                    prTitle={review.prTitle}
                    repoFullName={review.repoFullName}
                    prNumber={review.prNumber}
                    className="min-w-0 flex-1"
                  />
                  <Badge variant="outline" className="hidden sm:inline-flex">
                    {runTypeLabel(review.trigger, review.mode)}
                  </Badge>
                  <span
                    className="hidden shrink-0 text-right text-xs leading-4 tabular-nums text-muted-foreground sm:block"
                    title={`${review.tokens.toLocaleString()} tokens`}
                  >
                    {review.tokens.toLocaleString()}
                  </span>
                  <span
                    className="w-16 shrink-0 text-right text-xs leading-4 text-muted-foreground"
                    title={exactTime(review)}
                  >
                    {relativeTime(review)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-medium leading-4 text-faint">PR commands</h2>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <CommandChip command="@patchter review" />
            <CommandChip command="@patchter diagram" />
            <CommandChip command="@patchter ask" />
          </div>
          <p className="mt-3 text-xs leading-4 text-muted-foreground">
            Click a command to copy it, then paste it as a comment in any pull-request thread on a
            watched repository.
          </p>
        </div>
      </section>
    </div>
  );
}
