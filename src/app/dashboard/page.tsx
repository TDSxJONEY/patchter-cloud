/** Dashboard overview: installations, repos (with enable toggle), recent reviews. */
import Link from "next/link";
import {
  getDashboardCounts,
  listInstallationsWithRepos,
  listRecentFailures,
  listReviews,
} from "@/lib/queries";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  StatusBadge,
  Table,
  Td,
  Th,
} from "@/components/ui";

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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
        <p className="mt-1 text-sm text-slate-500">
          {counts.installations} installation{counts.installations === 1 ? "" : "s"} ·{" "}
          {counts.repos} repos · {counts.reviews} reviews · {counts.todayReviews} today ·{" "}
          {counts.totalTokens.toLocaleString()} tokens used
        </p>
      </div>

      {failures.length > 0 ? (
        <Card>
          <CardHeader
            title="Blocked & failed runs"
            subtitle="Quota, missing keys, paused repos, and dispatch failures — never silent"
          />
          <ul className="divide-y divide-slate-50">
            {failures.map((job) => (
              <li key={job.id} className="flex items-start justify-between px-5 py-3 text-sm">
                <div>
                  <span className="font-medium text-slate-800">
                    {job.repoFullName}#{job.prNumber}
                  </span>
                  <span className="ml-2 text-rose-600">{job.error ?? "failed"}</span>
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {job.updatedAt.toISOString().slice(0, 16).replace("T", " ")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* Installations + repos */}
      {installations.length === 0 ? (
        <Card>
          <EmptyState>
            No installations yet. Install the Patchter GitHub App on an account, then
            sign out and back in to sync.
          </EmptyState>
        </Card>
      ) : (
        installations.map((installation) => (
          <Card key={installation.id}>
            <CardHeader
              title={`${installation.accountLogin}`}
              subtitle={`GitHub installation ${installation.appInstallationId}${installation.suspended ? " · suspended" : ""}`}
              action={
                installation.suspended ? <Badge tone="red">suspended</Badge> : <Badge tone="green">active</Badge>
              }
            />
            {installation.repos.length === 0 ? (
              <EmptyState>
                No repos selected for this installation. Add repositories in your
                GitHub App settings — new PR events appear here automatically.
              </EmptyState>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Repository</Th>
                    <Th>PRs seen</Th>
                    <Th>Status</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {installation.repos.map((repo) => (
                    <tr key={repo.id}>
                      <Td className="font-medium text-slate-800">{repo.fullName}</Td>
                      <Td className="text-slate-500">{repo._count.pullRequests}</Td>
                      <Td>
                        {repo.enabled ? (
                          <Badge tone="green">reviewing</Badge>
                        ) : (
                          <Badge tone="slate">paused</Badge>
                        )}
                      </Td>
                      <Td className="text-right">
                        <form
                          action={async () => {
                            "use server";
                            const { toggleRepoEnabled } = await import("@/lib/actions");
                            await toggleRepoEnabled(repo.id, !repo.enabled);
                          }}
                        >
                          <button
                            type="submit"
                            className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                          >
                            {repo.enabled ? "pause" : "resume"}
                          </button>
                        </form>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        ))
      )}

      {/* Recent reviews */}
      <Card>
        <CardHeader
          title="Recent reviews"
          action={
            <Link href="/dashboard/reviews" className="text-xs text-sky-600 hover:underline">
              View all
            </Link>
          }
        />
        {recentReviews.length === 0 ? (
          <EmptyState>No reviews yet — open a pull request in a selected repo.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Repository</Th>
                <Th>PR</Th>
                <Th>Status</Th>
                <Th>Findings</Th>
                <Th>Tokens</Th>
                <Th>Finished</Th>
              </tr>
            </thead>
            <tbody>
              {recentReviews.map((review) => (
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