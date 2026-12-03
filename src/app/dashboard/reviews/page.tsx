/** Review history: filterable by trigger (PR vs @patchter) and status. */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { listReviews } from "@/lib/queries";
import { Badge, Card, CardHeader, EmptyState, RowAction, StatusBadge, Table, Td, Th } from "@/components/ui";

function relativeTime(date: Date | null): string {
  if (!date) return "—";
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

const TRIGGER_LABEL: Record<string, string> = {
  review: "review",
  ask: "@patchter Q&A",
  diagram: "@patchter diagram",
};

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
        <Stat
          label="Command split"
          value={`${prRuns} PR · ${commandRuns} @patchter`}
        />
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="self-center text-muted">trigger:</span>
        {[
          ["", "all"],
          ["pr", "PR auto-review"],
          ["comment", "@patchter commands"],
        ].map(([value, label]) => (
          <Link
            key={value || "all"}
            href={filterLink({ status, trigger: value || undefined })}
            className={`rounded-full px-2.5 py-1 ring-1 ring-inset ${
              (trigger ?? "") === value
                ? "bg-foreground text-background ring-foreground"
                : "text-muted ring-border hover:bg-surface-raised"
            }`}
          >
            {label}
          </Link>
        ))}
        <span className="ml-3 self-center text-muted">status:</span>
        {["success", "partial", "failed", "queued", "running"].map((value) => (
          <Link
            key={value}
            href={filterLink({ trigger, status: value })}
            className={`rounded-full px-2.5 py-1 ring-1 ring-inset ${
              status === value
                ? "bg-foreground text-background ring-foreground"
                : "text-muted ring-border hover:bg-surface-raised"
            }`}
          >
            {value} {counts[value] ?? 0}
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader title="Every run" subtitle="reviews, answers, and diagrams" />
        {filtered.length === 0 ? (
          <EmptyState>No runs match this filter.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Repository</Th>
                <Th>PR</Th>
                <Th>Trigger</Th>
                <Th>Status</Th>
                <Th>Findings</Th>
                <Th>Tokens</Th>
                <Th>Provider</Th>
                <Th>Finished</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((review) => (
                <tr key={review.id}>
                  <Td>{review.repoFullName}</Td>
                  <Td>
                    <Link
                      href={`/dashboard/reviews/${review.id}`}
                      className="text-accent hover:underline"
                    >
                      #{review.prNumber}
                    </Link>
                  </Td>
                  <Td>
                    <Badge tone={review.trigger === "comment" ? "blue" : "slate"}>
                      {review.trigger === "comment" ? TRIGGER_LABEL[review.mode] ?? review.mode : "PR"}
                    </Badge>
                  </Td>
                  <Td>
                    <StatusBadge status={review.status} />
                  </Td>
                  <Td className="text-muted">{review.findingsCount}</Td>
                  <Td className="text-muted">{review.tokens.toLocaleString()}</Td>
                  <Td className="font-mono text-xs text-muted">{review.provider ?? "—"}</Td>
                  <Td className="text-muted">{relativeTime(review.finishedAt)}</Td>
                  <Td>
                    <div className="flex justify-end">
                      <RowAction href={`/dashboard/reviews/${review.id}`}>
                        Inspect <ArrowRight size={11} />
                      </RowAction>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <div className="px-5 py-3.5">
        <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
        <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
      </div>
    </Card>
  );
}