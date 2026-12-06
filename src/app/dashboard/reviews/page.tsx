/** Runs: one honest totals line, a run-type filter, and rows that open the run.
 *
 *  The stat strip used to sum a capped `listReviews(100)` slice, so past 100
 *  runs the numbers understated the truth with nothing on screen saying so.
 *  Totals now come from uncounted aggregates, disclosed as one muted line
 *  instead of three cards: a list page states its numbers once and gets out of
 *  the way of the rows. The page title lives in the shell header, so nothing is
 *  repeated here, and the whole row is one link — the old Inspect column made
 *  a ~4px target out of a row that was already clickable. */

import Link from "next/link";
import { Search } from "lucide-react";
import { getReviewTotals, listReviews } from "@/lib/queries";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/patchter/empty-state";
import { RunRef } from "@/components/patchter/run-ref";
import { REVIEW_FILTERS, providerLabel, runTypeLabel } from "@/lib/trigger-label";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 100;

/** Relative time for the When column. An unfinished run has no finishedAt, so
 *  it falls back to createdAt — otherwise the two queued runs render "—" here
 *  while the Overview shows them as "1d ago", which is the same row on two
 *  screens disagreeing about when a run happened. */
function relativeTime(review: { finishedAt: Date | null; createdAt: Date }): string {
  const date = review.finishedAt ?? review.createdAt;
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
function exactTime(review: { finishedAt: Date | null; createdAt: Date }): string {
  const date = review.finishedAt ?? review.createdAt;
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export default async function ReviewsPage({
  searchParams,
}: {
  // Next 16: searchParams is a Promise — awaiting it is required
  searchParams: Promise<{ q?: string; trigger?: string; mode?: string; status?: string }>;
}) {
  const { q, trigger, mode, status } = await searchParams;
  const [reviews, totals] = await Promise.all([listReviews(PAGE_SIZE, { q, trigger, mode }), getReviewTotals()]);

  // status filtering stays client of the slice: it narrows an already-loaded
  // page, so it costs nothing and cannot desync from the row count.
  const visible = status ? reviews.filter((review) => review.status === status) : reviews;

  const filterLink = (params: Record<string, string | undefined>) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    return qs ? `/dashboard/reviews?${qs}` : "/dashboard/reviews";
  };

  const isFiltered = Boolean(q || trigger || mode || status);
  const truncated = (totals.totalRuns ?? 0) > PAGE_SIZE;
  // one muted line carries the disclosure this page owes: either the cap on the
  // slice it loaded, or the status narrowing applied to that slice.
  const disclosure = status
    ? `filtered to ${status} runs within the newest ${PAGE_SIZE.toLocaleString()} loaded`
    : truncated
      ? `newest ${PAGE_SIZE.toLocaleString()} of ${(totals.totalRuns ?? 0).toLocaleString()}`
      : null;

  return (
    <div className="max-w-[1200px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-xs leading-4 text-muted-foreground">
          <span className="tabular-nums text-foreground">{totals.totalRuns.toLocaleString()}</span> runs
          {" · "}
          <span className="tabular-nums text-foreground">{totals.totalFindings.toLocaleString()}</span>{" "}
          findings{" · "}
          <span className="tabular-nums text-foreground">{totals.totalTokens.toLocaleString()}</span>{" "}
          tokens
        </p>
        {disclosure ? (
          <p className="text-xs leading-4 text-muted-foreground">{disclosure}</p>
        ) : null}
      </div>

      {/* search + the run-type segmented control */}
      <div className="flex flex-wrap items-center gap-2">
        <form action="/dashboard/reviews" className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search repository or PR title"
            aria-label="Search runs by repository or PR title"
            className="pl-9"
          />
          {/* keep the active segment applied when searching */}
          {trigger ? <input type="hidden" name="trigger" value={trigger} /> : null}
          {mode ? <input type="hidden" name="mode" value={mode} /> : null}
        </form>

        <nav
          aria-label="Filter runs by type"
          className="inline-flex items-center gap-0.5 rounded-md border border-border p-0.5"
        >
          {REVIEW_FILTERS.map((filter) => {
            const active =
              (filter.params.trigger ?? undefined) === trigger &&
              (filter.params.mode ?? undefined) === mode;
            return (
              <Link
                key={filter.label}
                href={filterLink({ q, trigger: filter.params.trigger, mode: filter.params.mode })}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex h-7 items-center rounded-[5px] px-2.5 text-[13px] leading-5 transition-colors duration-120",
                  active
                    ? "bg-accent font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {filter.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border">
          {isFiltered ? (
            <EmptyState
              title="No runs match this filter."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/reviews">Clear filters</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No runs yet. Open a pull request on a watched repository, or comment @patchter review in any PR thread."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/repositories">Choose repositories</Link>
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Status</TableHead>
                <TableHead>Run</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Findings</TableHead>
                <TableHead className="text-right">Tokens</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((review) => (
                <TableRow
                  key={review.id}
                  className="group/row relative h-12 hover:bg-muted/50 has-[a:focus-visible]:bg-muted/50"
                >
                  <TableCell>
                    <StatusBadge status={review.status} />
                  </TableCell>
                  {/* The run record is the row's primary identifier and the one
                      column that can shrink safely under pressure. The title is
                      a real link, and its overlay makes the whole row one target
                      instead of adding an Inspect entry — a ~4px hit area the
                      critic flagged, now that every row opens the run anyway. */}
                  <TableCell className="max-w-[280px]">
                    <RunRef
                      prTitle={review.prTitle}
                      repoFullName={review.repoFullName}
                      prNumber={review.prNumber}
                      href={`/dashboard/reviews/${review.id}`}
                      className="[&_a]:after:absolute [&_a]:after:inset-0"
                    />
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{runTypeLabel(review.trigger, review.mode)}</Badge>
                  </TableCell>
                  {/* Q&A and diagram runs answer in the PR thread and never look
                      for findings, so "0" reads as "ran and found nothing" — a
                      false negative. Show the em dash and explain it below. */}
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {review.trigger === "comment" ? "—" : review.findingsCount}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {review.tokens.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {/* An unstarted run simply has no provider yet, so it gets
                        the same em dash Findings uses rather than a system
                        word. */}
                    {review.provider ? providerLabel(review.provider) : "—"}
                  </TableCell>
                  <TableCell
                    className="text-muted-foreground"
                    title={exactTime(review)}
                  >
                    {relativeTime(review)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {/* explains the em dashes above, and bridges the command vocabulary
              to the run vocabulary in one line: a user who copied
              "@patchter ask" from a chip should not have to guess that it
              produced a "@patchter Q&A" row */}
          <p className="mt-3 text-xs leading-4 text-muted-foreground">
            — means not applicable: @patchter ask and diagram runs answer in the PR
            thread rather than producing findings, and a run that has not started yet has no
            provider.
          </p>
        </div>
      )}
    </div>
  );
}