/** Overview: setup banner, KPI cards, quota gauge, repos with rules drawer, failure feed. */
import Link from "next/link";
import { ArrowUpRight, CircleCheck, RefreshCw } from "lucide-react";
import {
  getDashboardCounts,
  listInstallationsWithRepos,
  listRecentFailures,
  listReviews,
} from "@/lib/queries";
import { syncReposAction, toggleRepoEnabled } from "@/lib/actions";
import { installationKeyStatus } from "@/lib/byok";
import { Badge, Card, CardHeader, StatusBadge, Table, Td, Th } from "@/components/ui";
import { RepoRulesDrawer, type RepoRuleValues } from "./repo-rules-drawer";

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
  const keyStatuses = await Promise.all(
    installations.map((installation) => installationKeyStatus(installation.id)),
  );

  const quotaUsed = counts.todayReviews;
  const quotaCap = installations.reduce((max, i) => {
    const caps = i.repos.map((r) => r.dailyCap);
    return caps.length ? Math.max(max, ...caps) : max;
  }, 50);
  const quotaPct = Math.min(100, Math.round((quotaUsed / quotaCap) * 100));

  const appInstalled = installations.length > 0;
  const keyVerified = keyStatuses.some(
    (status) => status.nvidia.stored || status.openrouter.stored,
  );
  const reposActive = installations.some((i) => i.repos.some((r) => r.enabled));
  const setupSteps = [
    {
      done: appInstalled,
      label: "GitHub App installed",
      action: { href: "https://github.com/settings/installations", label: "Install on GitHub ↗" },
    },
    {
      done: keyVerified,
      label: "BYOK LLM key verified",
      action: { href: "/dashboard/settings", label: "Add a key →" },
    },
    {
      done: reposActive,
      label: "Repositories active",
      action: { href: "#repos", label: "Manage below ↓" },
    },
  ];
  const setupComplete = setupSteps.every((step) => step.done);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Overview</h1>
        <p className="mt-1 text-sm text-muted">
          Agent activity across your installations.
        </p>
      </div>

      {/* setup readiness */}
      <Card>
        <div className="px-5 py-4">
          <details open={!setupComplete}>
            <summary className="cursor-pointer text-sm font-semibold">
              {setupComplete ? (
                <span className="inline-flex items-center gap-2 text-emerald-400">
                  <CircleCheck size={15} /> Setup complete — Patchter is reviewing
                </span>
              ) : (
                <span>
                  Finish setup{" "}
                  <span className="text-muted">
                    ({setupSteps.filter((s) => s.done).length}/3 done)
                  </span>
                </span>
              )}
            </summary>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {setupSteps.map((step) => (
                <div
                  key={step.label}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-2 text-sm">
                    {step.done ? (
                      <CircleCheck size={14} className="text-emerald-400" />
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border border-zinc-600" />
                    )}
                    <span className={step.done ? "text-muted line-through" : ""}>
                      {step.label}
                    </span>
                  </div>
                  {!step.done ? (
                    <a
                      href={step.action.href}
                      className="mt-2 inline-block text-xs font-medium text-accent hover:underline"
                    >
                      {step.action.label}
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </details>
        </div>
      </Card>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Reviews today" value={String(counts.todayReviews)} sub={`of ${quotaCap} daily cap`} />
        <KpiCard label="Total reviews" value={String(counts.reviews)} sub={`${counts.totalReviews} counted runs`} />
        <KpiCard label="Tokens used" value={counts.totalTokens.toLocaleString()} sub="all time" />
        <KpiCard label="Repos watched" value={String(counts.repos)} sub={`${counts.installations} installations`} />
      </div>

      {/* quota gauge */}
      <Card>
        <CardHeader title="Daily quota" subtitle={`${quotaUsed} / ${quotaCap} attempts today`} />
        <div className="px-5 py-4">
          <div className="h-2 overflow-hidden rounded-full bg-surface-raised">
            <div
              className={`h-full rounded-full ${quotaPct > 80 ? "bg-rose-500" : "bg-accent"}`}
              style={{ width: `${Math.max(quotaPct, 1)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            Attempts count at dispatch — a failing review still spends quota, because the
            LLM call already happened.
          </p>
        </div>
      </Card>

      {/* installations + repos */}
      {installations.map((installation, index) => (
        <Card key={installation.id} id="repos">
          <CardHeader
            title={installation.accountLogin}
            subtitle={`GitHub installation ${installation.appInstallationId}${keyStatuses[index] && (keyStatuses[index].nvidia.stored || keyStatuses[index].openrouter.stored) ? "" : " · no BYOK key"}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {installation.suspended ? (
                  <Badge tone="red">suspended</Badge>
                ) : (
                  <Badge tone="green">active</Badge>
                )}
                <a
                  href={`https://github.com/settings/installations/${installation.appInstallationId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted ring-1 ring-inset ring-border hover:bg-surface-raised hover:text-foreground"
                >
                  Manage Repos on GitHub <ArrowUpRight size={12} />
                </a>
                <form action={syncReposAction}>
                  <input type="hidden" name="installationId" value={installation.id} />
                  <button
                    type="submit"
                    className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted ring-1 ring-inset ring-border hover:bg-surface-raised hover:text-foreground"
                  >
                    <RefreshCw size={12} /> Sync Repos
                  </button>
                </form>
              </div>
            }
          />
          {installation.repos.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">
              No repos selected — add them in your GitHub App settings.
            </p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Repository</Th>
                  <Th>PRs</Th>
                  <Th>Rules</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {installation.repos.map((repo) => (
                  <tr key={repo.id}>
                    <Td className="font-medium">{repo.fullName}</Td>
                    <Td className="text-muted">{repo._count.pullRequests}</Td>
                    <Td className="text-xs text-muted">
                      {repo.strictness}
                      {repo.ignorePaths.length > 0 ? ` · ${repo.ignorePaths.length} ignore globs` : ""}
                      {repo.customInstructions ? " · custom instructions" : ""}
                    </Td>
                    <Td>
                      {repo.enabled ? (
                        <Badge tone="green">active</Badge>
                      ) : (
                        <Badge tone="slate">paused</Badge>
                      )}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <RepoRulesDrawer repo={repo as RepoRuleValues} />
                        <form
                          action={async () => {
                            "use server";
                            await toggleRepoEnabled(repo.id, !repo.enabled);
                          }}
                        >
                          <button
                            type="submit"
                            className="rounded px-2 py-1 text-xs text-muted hover:bg-surface-raised"
                          >
                            {repo.enabled ? "pause" : "resume"}
                          </button>
                        </form>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      ))}

      {/* failure feed */}
      {failures.length > 0 && (
        <Card>
          <CardHeader
            title="Blocked & failed runs"
            subtitle="Quota, missing keys, paused repos, dispatch failures — never silent"
          />
          <ul className="divide-y divide-border">
            {failures.map((job) => (
              <li key={job.id} className="flex items-start justify-between px-5 py-3 text-sm">
                <div>
                  <span className="font-medium">
                    {job.repoFullName}#{job.prNumber}
                  </span>{" "}
                  <span className="font-mono text-xs text-muted">{job.mode}</span>
                  <span className="ml-2 text-rose-400">{job.error ?? "failed"}</span>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {job.updatedAt.toISOString().slice(0, 16).replace("T", " ")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* recent reviews */}
      <Card>
        <CardHeader
          title="Recent reviews"
          action={
            <Link href="/dashboard/reviews" className="text-xs text-accent hover:underline">
              View all
            </Link>
          }
        />
        {recentReviews.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">No reviews yet.</p>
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
                <Th>Finished</Th>
              </tr>
            </thead>
            <tbody>
              {recentReviews.map((review) => (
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
                      {review.trigger === "comment" ? review.mode : "PR"}
                    </Badge>
                  </Td>
                  <Td>
                    <StatusBadge status={review.status} />
                  </Td>
                  <Td className="text-muted">{review.findingsCount}</Td>
                  <Td className="text-muted">{review.tokens.toLocaleString()}</Td>
                  <Td className="text-muted">{relativeTime(review.finishedAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <div className="px-5 py-4">
        <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
        <p className="mt-0.5 text-xs text-muted">{sub}</p>
      </div>
    </Card>
  );
}