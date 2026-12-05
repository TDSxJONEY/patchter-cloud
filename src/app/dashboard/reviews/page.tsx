/** Run History: filterable by trigger (PR vs @patchter) and status. */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { listReviews } from "@/lib/queries";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { providerLabel, runTypeLabel } from "@/lib/trigger-label";
import { cn } from "@/lib/utils";

/** Relative time for the Finished column. An unfinished run has no finishedAt,
 *  so it falls back to createdAt — otherwise the two queued runs render "—"
 *  here while the Overview shows them as "1d ago", which is the same row on two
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

const rowLabel = (review: { trigger: string; mode: string }) =>
  runTypeLabel(review.trigger, review.mode);

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; trigger?: string }>;
}) {
  const { status, trigger } = await searchParams;
  const reviews = await listReviews(100);
  const filtered = reviews.filter(
    (review) =>
      (!status || review.status === status) &&
      (!trigger ||
        (trigger === "pr" ? review.trigger === "pr" : review.trigger === "comment")),
  );

  const counts = reviews.reduce<Record<string, number>>((acc, review) => {
    acc[review.status] = (acc[review.status] ?? 0) + 1;
    return acc;
  }, {});

  const totalFindings = reviews.reduce((sum, review) => sum + review.findingsCount, 0);
  const totalTokens = reviews.reduce((sum, review) => sum + review.tokens, 0);
  const prRuns = reviews.filter((review) => review.trigger === "pr").length;
  const commandRuns = reviews.length - prRuns;

  const filterLink = (params: Record<string, string | undefined>) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    return qs ? `/dashboard/reviews?${qs}` : "/dashboard/reviews";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Run History</h1>
        <p className="mt-1 text-sm text-muted">
          Every review, answer, and diagram the agent has produced.
        </p>
      </div>

      {/* compact stat strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total findings caught" value={totalFindings.toLocaleString()} />
        <Stat label="Total tokens" value={totalTokens.toLocaleString()} />
        <Stat label="Command split" value={`${prRuns} PR · ${commandRuns} @patchter`} />
      </div>

      {/* filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">trigger:</span>
        {[
          ["", "all"],
          ["pr", "PR review"],
          ["comment", "@patchter commands"],
        ].map(([value, label]) => (
          <Link
            key={value || "all"}
            href={filterLink({ status, trigger: value || undefined })}
            className={cn(
              "rounded-full px-2.5 py-1 ring-1 ring-inset transition-colors",
              (trigger ?? "") === value
                ? "bg-foreground text-background ring-foreground"
                : "text-muted ring-border hover:bg-surface-raised",
            )}
          >
            {label}
          </Link>
        ))}
        <span className="ml-2 text-muted">status:</span>
        {["success", "partial", "failed", "queued", "running"].map((value) => (
          <Link
            key={value}
            href={filterLink({ trigger, status: value })}
            className={cn(
              "rounded-full px-2.5 py-1 ring-1 ring-inset transition-colors",
              status === value
                ? "bg-foreground text-background ring-foreground"
                : "text-muted ring-border hover:bg-surface-raised",
            )}
          >
            {value} {counts[value] ?? 0}
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Every run</CardTitle>
        </CardHeader>
        {filtered.length === 0 ? (
          <CardContent>
            <p className="py-8 text-center text-sm text-muted">
              No runs match this filter.{" "}
              <Link href="/dashboard/reviews" className="text-accent hover:underline">
                Clear filters
              </Link>
            </p>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repository</TableHead>
                <TableHead>PR</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Findings</TableHead>
                <TableHead>Tokens</TableHead>
                <TableHead>Provider</TableHead>
                {/* not "Finished": an unfinished run has no finishedAt, and
                    labelling its createdAt fallback "Finished" made a Queued row
                    read "Finished 1d ago" — the row contradicting its own badge */}
                <TableHead>Last activity</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((review) => (
                <TableRow key={review.id}>
                  <TableCell>{review.repoFullName}</TableCell>
                  <TableCell>
                    <Link
                      href={`/dashboard/reviews/${review.id}`}
                      className="text-accent hover:underline"
                    >
                      #{review.prNumber}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={review.trigger === "comment" ? "default" : "outline"}>{rowLabel(review)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={review.status} />
                  </TableCell>
                  <TableCell className="text-muted">{review.findingsCount}</TableCell>
                  <TableCell className="text-muted">{review.tokens.toLocaleString()}</TableCell>
                  <TableCell className="text-muted">{providerLabel(review.provider)}</TableCell>
                  <TableCell className="text-muted">{relativeTime(review)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/dashboard/reviews/${review.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      Inspect <ArrowRight size={11} />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="px-5 py-3.5">
        <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
        <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}