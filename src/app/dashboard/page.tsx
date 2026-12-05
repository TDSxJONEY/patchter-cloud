/** Focused Overview: what happened, and what to do next.
 *
 *  The old page tried to be the whole product on one screen — a "Finish setup"
 *  nag demanding BYOK, a duplicate full-width quota gauge, and the repository
 *  table with its rules sheet. All three are gone: the nag contradicted the
 *  free tier (hosted keys already dispatch), the gauge duplicated card 1's
 *  progress bar, and repository management now belongs to
 *  /dashboard/repositories (M3). What is left is a four-KPI read of today over
 *  a two-column activity feed, with one accent-budgeted call to action per
 *  state: the filled "Open pull requests" button in the first-review banner is
 *  the only loud action when the banner is up, so the empty state below it
 *  deliberately drops its own chips and link instead of re-stating them.
 */

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  countRecentFailures,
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
  // floor, not round: Math.round makes a 90-second-old run read "2m ago",
  // which ages data the user just watched happen
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default async function DashboardPage() {
  const [counts, installations, recentReviews, failures, totalFailures] = await Promise.all([
    getDashboardCounts(),
    listInstallationsWithRepos(),
    listReviews(8),
    listRecentFailures(6),
    countRecentFailures(),
  ]);

  const { todayReviews, effectiveCap, tier } = counts.quota;
  const quotaPct =
    effectiveCap > 0 ? Math.min(100, Math.round((todayReviews / effectiveCap) * 100)) : 0;
  const quotaWarn = quotaPct > 80;
  const pausedRepos = counts.repos - counts.activeRepos;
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
          {/* justify-between + flex-1: cards 2-4 are stretched to card 1's
              height by the grid, so their sub-labels need to sit on the row's
              bottom baseline instead of floating under the value */}
          <CardContent className="flex flex-1 flex-col justify-between px-5">
            <div>
              <p className="text-sm text-muted">Reviews today</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {todayReviews}{" "}
                <span className="text-base font-medium text-muted">of {effectiveCap}</span>
              </p>
            </div>
            <Progress
              value={quotaPct}
              className={cn(
                "mt-3",
                // /45, not /30: the critic measured the /30 track at 1.54:1
                // against the card, so at 0 of 10 the scale reads as a smudge
                // rather than a defined empty track
                quotaWarn
                  ? "bg-rose-500/45 [&_[data-slot=progress-indicator]]:bg-rose-500"
                  : "bg-accent/45",
              )}
            />
            {tier === "free" ? (
              <p className="mt-2 text-xs text-muted">
                Free tier: {effectiveCap} reviews per installation daily, resets at 00:00 UTC.{" "}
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
          sub={
            pausedRepos > 0
              ? `${pausedRepos} of ${counts.repos} watched repositories paused`
              : `${counts.repos} watched repositories`
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: recent activity — every run one hop from its detail page. */}
        <Card>
          {/* `flex` (not `flex-row`) — CardHeader is display:grid, and
              flex-direction alone is inert on a grid container, so the inline
              "View all" wrapped onto its own line under the title. */}
          <CardHeader className="flex items-center justify-between gap-4 px-5 space-y-0">
            <CardTitle className="text-sm">Recent activity</CardTitle>
            <Link href="/dashboard/reviews" className="text-xs text-accent hover:underline">
              View all
            </Link>
          </CardHeader>
          {recentReviews.length === 0 ? (
            /* centered, not top-aligned: the grid stretches this card to the
               right column's height, and top-aligned short copy pooled ~185px
               of dead card below it — enough that in the first-run state the
               card's bottom border fell past the fold. Centering splits the
               slack above and below so the visible card is never empty. */
            <CardContent className="flex flex-1 flex-col justify-center px-5 py-5">
              <div className="w-full">
              <p className="text-sm">No runs yet.</p>
              <p className="mt-1 text-sm text-muted">
                {firstRun
                  ? "Open a pull request on a watched repository, or comment a @patchter command in any PR thread — Patchter answers in the same thread."
                  : "Open a pull request on a watched repository and Patchter reviews it automatically — or comment a @patchter command in any PR thread."}
              </p>
              {/* The repo link is demoted to a plain text link (not an accent
                  CTA) so it always survives the banner's dismissal without
                  competing with the banner's filled button for accent. The
                  command chips stay in the PR-commands panel and appear here
                  only when no banner is showing, so the three commands never
                  render twice on one screen. */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {firstRepo ? (
                  <a
                    href={`https://github.com/${firstRepo.fullName}/pulls`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      "text-sm underline underline-offset-4",
                      firstRun
                        ? "text-muted hover:text-foreground"
                        : "font-medium text-foreground hover:text-accent",
                    )}
                  >
                    Open pull requests for {firstRepo.fullName}
                  </a>
                ) : null}
                {firstRun ? null : (
                  <>
                    <CommandChip command="@patchter review" />
                    <CommandChip command="@patchter ask" />
                  </>
                )}
              </div>
              </div>
            </CardContent>
          ) : (
            <ul className="divide-y divide-border">
              {recentReviews.map((review) => (
                <li key={review.id}>
                  <Link
                    href={`/dashboard/reviews/${review.id}`}
                    className="group flex items-center gap-3 px-5 py-2.5 text-sm transition-colors hover:bg-white/5"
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
                      {/* a not-yet-finished run has no finishedAt — fall back to
                          when it was created so a queued row still says when */}
                      {review.finishedAt
                        ? relativeTime(review.finishedAt)
                        : relativeTime(review.createdAt)}
                    </span>
                    {/* persistent affordance: the row is a link, so it must not
                        rely on hover to say so (the council's hover-only rule) */}
                    <ChevronRight
                      size={13}
                      className="shrink-0 text-muted transition-colors group-hover:text-accent"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {/* listReviews caps at 8 rows; without this a busy account would
              silently hide runs behind a card that looks complete */}
          {recentReviews.length > 0 && counts.reviews > recentReviews.length ? (
            <p className="px-5 pb-3 text-xs text-muted">
              Showing the {recentReviews.length} most recent of{" "}
              {counts.reviews.toLocaleString()} runs.
            </p>
          ) : null}
        </Card>

        {/* Right: what to fix, plus the commands that cause it. */}
        <div className="flex h-full flex-col gap-4">
          <Card>
            <CardHeader className="px-5 space-y-0">
              <CardTitle className="text-sm">Blocked & failed runs</CardTitle>
            </CardHeader>
            {failures.length === 0 ? (
              /* centered like its two sibling cards, so the three cards in this
                 row share one vertical rule instead of each inventing its own */
              <CardContent className="flex flex-1 items-center px-5 py-4">
                <p className="text-sm text-muted">
                  Nothing blocked right now. When a run is stopped before it can spend tokens
                  — because the repository is paused, the daily cap is reached, or no key is
                  available — it is reported here with the reason and a link to the run.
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
                    <p className="mt-1 text-xs leading-snug text-rose-400">
                      {job.error ?? "failed"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {/* symmetric disclosure for this card's own cap at 6 */}
            {failures.length > 0 && totalFailures > failures.length ? (
              <p className="px-5 pb-3 text-xs text-muted">
                Showing the {failures.length} most recent of {totalFailures.toLocaleString()}{" "}
                blocked runs.
              </p>
            ) : null}
          </Card>

          <Card className="flex-1">
            <CardHeader className="px-5 space-y-0">
              <CardTitle className="text-sm">PR commands</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 items-center px-5 py-4">
              <div className="w-full">
                <div className="flex flex-wrap gap-2">
                  <CommandChip command="@patchter review" />
                  <CommandChip command="@patchter diagram" />
                  <CommandChip command="@patchter ask" />
                </div>
                <p className="mt-3 text-xs text-muted">
                  Click a command to copy it, then paste it as a comment in any pull-request
                  thread on a watched repository.
                </p>
              </div>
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
      <CardContent className="flex flex-1 flex-col justify-between px-5">
        <div>
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
        </div>
        <p className="mt-0.5 text-xs text-muted">{sub}</p>
      </CardContent>
    </Card>
  );
}