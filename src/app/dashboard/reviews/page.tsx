/** Run History: searchable and filterable by run type, with honest totals.
 *
 *  The stat strip used to sum a capped `listReviews(100)` slice, so past 100
 *  runs the numbers understated the truth with nothing on screen saying so —
 *  the same defect class the Overview's cards were fixed for in M2. Totals now
 *  come from uncounted aggregates and the table discloses its own page size. */

import Link from "next/link";
import { Search } from "lucide-react";
import { getReviewTotals, listReviews } from "@/lib/queries";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { REVIEW_FILTERS, providerLabel, runTypeLabel } from "@/lib/trigger-label";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 100;

/** Relative time for the Last activity column. An unfinished run has no
 *  finishedAt, so it falls back to createdAt — otherwise the two queued runs
 *  render "—" here while the Overview shows them as "1d ago", which is the same
 *  row on two screens disagreeing about when a run happened. */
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

const rowLabel = (review: { trigger: string; mode: string }) =>
  runTypeLabel(review.trigger, review.mode);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Run History</h1>
        <p className="mt-1 text-sm text-muted">
          Every review, answer, and diagram the agent has produced.
        </p>
      </div>

      {/* stat strip — aggregated over ALL rows, never the page slice */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total runs" value={totals.totalRuns.toLocaleString()} />
        <Stat label="Total findings" value={totals.totalFindings.toLocaleString()} />
        <Stat
          label="Tokens"
          value={totals.totalTokens.toLocaleString()}
          sub="all LLM calls, all time"
        />
      </div>

      {/* search + the four mapped filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        <form action="/dashboard/reviews" className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search repository or PR title"
            aria-label="Search runs by repository or PR title"
            className="h-8 w-full rounded-lg border border-input bg-background pl-7 pr-2 text-xs"
          />
          {/* keep the active pill applied when searching */}
          {trigger ? <input type="hidden" name="trigger" value={trigger} /> : null}
          {mode ? <input type="hidden" name="mode" value={mode} /> : null}
        </form>

        {REVIEW_FILTERS.map((filter) => {
          const active =
            (filter.params.trigger ?? undefined) === trigger &&
            (filter.params.mode ?? undefined) === mode;
          return (
            <Link
              key={filter.label}
              href={filterLink({ q, trigger: filter.params.trigger, mode: filter.params.mode })}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs ring-1 ring-inset transition-colors",
                active
                  ? "bg-foreground text-background ring-foreground"
                  : "text-muted ring-border hover:bg-surface-raised",
              )}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4 px-5 space-y-0">
          <CardTitle className="text-sm">Every run</CardTitle>
          {truncated ? (
            <span className="text-xs text-muted">
              newest {PAGE_SIZE.toLocaleString()} of {totals.totalRuns.toLocaleString()}
            </span>
          ) : null}
        </CardHeader>
        {visible.length === 0 ? (
          <CardContent className="px-5 py-5">
            {isFiltered ? (
              <p className="text-sm">
                No runs match this filter.{" "}
                <Link href="/dashboard/reviews" className="text-accent hover:underline">
                  Clear filters
                </Link>
              </p>
            ) : (
              <>
                <p className="text-sm">No reviews yet.</p>
                <p className="mt-1 text-sm text-muted">
                  Open a pull request on a watched repository, or comment{" "}
                  <span className="font-medium text-foreground">@patchter review</span> in any PR
                  thread — Patchter answers in the same thread.
                </p>
              </>
            )}
          </CardContent>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Repository</TableHead>
                  <TableHead>PR</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Findings</TableHead>
                  <TableHead>Tokens</TableHead>
                  {/* Provider and Last activity drop below lg: at 900px the table's nine
                    columns overflowed the card and three of them were clipped
                    mid-word with no visible scrollbar, so the data was
                    unreachable rather than merely scrolled. The run record on
                    the detail page still carries both. */}
                  <TableHead className="hidden lg:table-cell">Provider</TableHead>
                  <TableHead className="hidden lg:table-cell">Last activity</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((review) => (
                  <TableRow key={review.id}>
                    {/* The repo name is the widest fixed block in the row and the one column
                    that can shrink safely: at 900px seven columns need ~626px
                    inside a 594px card and the Inspect entry was being clipped
                    to "In". Capping the name below lg (with a title tooltip so
                    the full path is still reachable) buys the ~32px back. */}
                  <TableCell
                    className="max-w-[140px] truncate lg:max-w-[220px]"
                    title={review.repoFullName}
                  >
                    {review.repoFullName}
                  </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/reviews/${review.id}`}
                        className="text-accent hover:underline"
                      >
                        #{review.prNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={review.trigger === "comment" ? "default" : "outline"}>
                        {rowLabel(review)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={review.status} />
                    </TableCell>
                    {/* Q&A and diagram runs answer in the PR thread and never look for
                        findings, so "0" reads as "ran and found nothing" — a
                        false negative. Show the em dash and explain it once. */}
                    <TableCell className="text-muted">
                      {review.trigger === "comment" ? "—" : review.findingsCount}
                    </TableCell>
                    <TableCell className="text-muted">{review.tokens.toLocaleString()}</TableCell>
                    <TableCell className="hidden text-muted lg:table-cell">
                      {/* providerLabel says "pending" for a null provider —
                          internal vocabulary. An unstarted run simply has no
                          provider yet, so show the same em dash the Findings
                          column uses rather than a system word. */}
                      {review.provider ? providerLabel(review.provider) : "—"}
                    </TableCell>
                    <TableCell className="hidden text-muted lg:table-cell">
                      {relativeTime(review)}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/reviews/${review.id}`}
                        className="text-xs font-medium text-accent hover:underline"
                      >
                        Inspect
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {/* explains the em dashes above, and bridges the command
                vocabulary to the run vocabulary in one line: a user who copied
                "@patchter ask" from a chip should not have to guess that it
                produced a "@patchter Q&A" row */}
            <p className="px-5 pb-3 text-xs text-muted">
              — means not applicable: @patchter ask and diagram runs answer in the PR
              thread rather than producing findings, and a run that has not started yet has no
              provider.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-1 flex-col justify-between px-5">
        <div>
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
        </div>
        {sub ? <p className="mt-0.5 text-xs text-muted">{sub}</p> : null}
      </CardContent>
    </Card>
  );
}