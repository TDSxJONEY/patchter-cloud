/** Review history: all reviews, filterable by status via query string. */
import Link from "next/link";
import { listReviews } from "@/lib/queries";
import { Card, CardHeader, EmptyState, StatusBadge, Table, Td, Th } from "@/components/ui";

function relativeTime(date: Date | null): string {
  if (!date) return "—";
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const reviews = await listReviews(100);
  const filtered = status ? reviews.filter((r) => r.status === status) : reviews;

  const counts = reviews.reduce<Record<string, number>>((acc, review) => {
    acc[review.status] = (acc[review.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Review history</h1>
          <p className="mt-1 text-sm text-slate-500">
            {filtered.length} review{filtered.length === 1 ? "" : "s"}
            {status ? ` with status "${status}"` : ""}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          {["", "success", "partial", "failed", "queued", "running"].map((value) => {
            const count = value === "" ? reviews.length : (counts[value] ?? 0);
            const active = (status ?? "") === value;
            return (
              <Link
                key={value || "all"}
                href={value ? `/dashboard/reviews?status=${value}` : "/dashboard/reviews"}
                className={`rounded-full px-2.5 py-1 ring-1 ring-inset ${
                  active
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "text-slate-500 ring-slate-200 hover:bg-slate-100"
                }`}
              >
                {value || "all"} {count}
              </Link>
            );
          })}
        </div>
      </div>

      <Card>
        <CardHeader title="Every review run" />
        {filtered.length === 0 ? (
          <EmptyState>No reviews match this filter.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Repository</Th>
                <Th>PR</Th>
                <Th>Status</Th>
                <Th>Findings</Th>
                <Th>Tokens</Th>
                <Th>Provider</Th>
                <Th>Finished</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((review) => (
                <tr key={review.id}>
                  <Td className="text-slate-700">{review.repoFullName}</Td>
                  <Td>
                    <Link
                      href={`/dashboard/reviews/${review.id}`}
                      className="text-sky-600 hover:underline"
                    >
                      #{review.prNumber}
                    </Link>
                  </Td>
                  <Td>
                    <StatusBadge status={review.status} />
                  </Td>
                  <Td className="text-slate-500">{review.findingsCount}</Td>
                  <Td className="text-slate-500">{review.tokens.toLocaleString()}</Td>
                  <Td className="font-mono text-xs text-slate-400">{review.provider ?? "—"}</Td>
                  <Td className="text-slate-400">{relativeTime(review.finishedAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}