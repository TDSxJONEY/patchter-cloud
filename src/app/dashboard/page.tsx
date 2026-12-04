/** Overview: setup banner, KPI cards, quota gauge, repos with rules drawer, failure feed. */
import Link from "next/link";
import { ArrowUpRight, CircleCheck, ExternalLink } from "lucide-react";
import {
  getDashboardCounts,
  listInstallationsWithRepos,
  listRecentFailures,
  listReviews,
} from "@/lib/queries";
import { toggleRepoEnabled } from "@/lib/actions";
import { installationKeyStatus } from "@/lib/byok";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RepoRulesSheet, type RepoRuleValues } from "./repo-rules-sheet";
import { CommandChip } from "@/components/command-chip";
import { SyncReposButton } from "./sync-repos-button";
import { jobLabel, runTypeLabel } from "@/lib/trigger-label";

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

  const quotaCap = installations.reduce((max, i) => {
    const caps = i.repos.map((r) => r.dailyCap);
    return caps.length ? Math.max(max, ...caps) : max;
  }, 50);
  const quotaPct = Math.min(100, Math.round((counts.todayReviews / quotaCap) * 100));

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
      label: keyVerified ? "BYOK LLM key verified" : "Add a BYOK LLM key",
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
        <p className="mt-1 text-sm text-muted">Agent activity across your installations.</p>
      </div>

      {/* setup readiness */}
      <Card>
        <CardContent className="px-5 py-4">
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
                <div key={step.label} className="rounded-lg border border-border bg-background p-3">
                  <div className="flex items-center gap-2 text-sm">
                    {step.done ? (
                      <CircleCheck size={14} className="text-emerald-400" />
                    ) : (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-dashed border-amber-400/70 bg-amber-400/10"
                        aria-hidden
                      />
                    )}
                    <span className={step.done ? "text-muted line-through" : ""}>{step.label}</span>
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
        </CardContent>
      </Card>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Reviews today" value={String(counts.todayReviews)} sub={`of ${quotaCap} daily cap`} />
        <KpiCard label="Total reviews" value={String(counts.reviews)} sub={`${counts.totalReviews} counted against quota`} />
        <KpiCard label="Tokens used" value={counts.totalTokens.toLocaleString()} sub="all time" />
        <KpiCard label="Repos watched" value={String(counts.repos)} sub={`${counts.installations} installations`} />
      </div>

      {/* quota gauge */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Daily quota</CardTitle>
        </CardHeader>
        <CardContent className="px-5 py-4">
          <div className="h-2 overflow-hidden rounded-full bg-surface-raised">
            <div
              className={`h-full rounded-full ${quotaPct > 80 ? "bg-rose-500" : "bg-accent"}`}
              style={{ width: `${Math.max(quotaPct, 1)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            {counts.todayReviews} of {quotaCap} reviews today. Reviews count at dispatch —
            a failing review still spends quota, because the LLM call already happened.
          </p>
          <p className="mt-1 text-xs text-muted">
            Caps are set per repository in Rules. Usage resets daily.
          </p>
        </CardContent>
      </Card>

      {/* installations + repos — the #repos anchor always exists so the setup
          banner's action never dead-ends, even with zero installations */}
      <div id="repos" className="scroll-mt-16 space-y-8">
        {installations.length === 0 ? (
          <Card>
            <CardContent>
              <p className="py-8 text-center text-sm text-muted">
                No app installation yet — install Patchter on your GitHub account, then
                sign in again to sync your repositories.
              </p>
              <div className="flex justify-center">
                <Button variant="outline" size="sm" asChild>
                  <a
                    href="https://github.com/apps/patchter-review/installations/new"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Install GitHub App <ArrowUpRight size={12} />
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
        {installations.map((installation, index) => (
        <Card key={installation.id} id="repos" className="scroll-mt-16">
          <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="text-sm">{installation.accountLogin}</CardTitle>
              <p className="mt-0.5 text-xs text-muted">
                GitHub installation {installation.appInstallationId}
                {keyStatuses[index] && (keyStatuses[index].nvidia.stored || keyStatuses[index].openrouter.stored)
                  ? ""
                  : " · no BYOK key"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {installation.suspended ? <Badge variant="destructive">suspended</Badge> : <Badge>active</Badge>}
              <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                <a
                  href={`https://github.com/settings/installations/${installation.appInstallationId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Manage Repos on GitHub <ArrowUpRight size={12} />
                </a>
              </Button>
              <SyncReposButton installationId={installation.id} />
            </div>
          </CardHeader>
          {installation.repos.length === 0 ? (
            <CardContent>
              <p className="py-8 text-center text-sm text-muted">
                No repos selected — add them in your GitHub App settings, then Sync.
              </p>
            </CardContent>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Repository</TableHead>
                  <TableHead>PRs</TableHead>
                  <TableHead>Rules</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {installation.repos.map((repo) => (
                  <TableRow key={repo.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://github.com/${repo.fullName}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium hover:text-accent"
                        >
                          {repo.fullName}
                        </a>
                        <a
                          href={`https://github.com/${repo.fullName}/pulls`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-muted hover:text-accent"
                          title="Open pull requests"
                        >
                          <ExternalLink size={12} />
                        </a>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-wide text-muted">
                          Try on a PR
                        </span>
                        <CommandChip command="@patchter diagram" />
                        <CommandChip command="@patchter review" />
                      </div>
                    </TableCell>
                    <TableCell className="text-muted">{repo._count.pullRequests}</TableCell>
                    <TableCell className="text-xs text-muted">
                      {repo.strictness}
                      {repo.ignorePaths.length > 0 ? ` · ${repo.ignorePaths.length} ignore globs` : ""}
                      {repo.customInstructions ? " · custom instructions" : ""}
                    </TableCell>
                    <TableCell>
                      {repo.enabled ? <Badge>active</Badge> : <Badge variant="outline">paused</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        <RepoRulesSheet repo={repo as RepoRuleValues} />
                        <form
                          action={async () => {
                            "use server";
                            await toggleRepoEnabled(repo.id, !repo.enabled);
                          }}
                        >
                          <Button variant="outline" size="sm" className="h-7 text-xs" type="submit">
                            {repo.enabled ? "Pause" : "Resume"}
                          </Button>
                        </form>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      ))}
      </div>

      {/* failure feed */}
      {failures.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Blocked & failed runs</CardTitle>
          </CardHeader>
          <ul className="divide-y divide-border">
            {failures.map((job) => (
              <li key={job.id} className="flex items-start justify-between px-5 py-3 text-sm">
                <div>
                  {/* the run's type in shared vocabulary; the repo/PR links to the
                      run's detail so a surfaced failure never dead-ends */}
                  <span className="font-medium">
                    {job.reviewId ? (
                      <Link
                        href={`/dashboard/reviews/${job.reviewId}`}
                        className="text-accent hover:underline"
                      >
                        {job.repoFullName}#{job.prNumber}
                      </Link>
                    ) : (
                      `${job.repoFullName}#${job.prNumber}`
                    )}
                  </span>{" "}
                  <span className="text-muted">{jobLabel(job.event, job.mode)}</span>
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
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm">Recent reviews</CardTitle>
          <Link href="/dashboard/reviews" className="text-xs text-accent hover:underline">
            View all
          </Link>
        </CardHeader>
        {recentReviews.length === 0 ? (
          <CardContent>
            <p className="py-8 text-center text-sm text-muted">No reviews yet.</p>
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
                <TableHead>Finished</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentReviews.map((review) => (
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
                    <Badge variant={review.trigger === "comment" ? "default" : "outline"}>
                      {runTypeLabel(review.trigger, review.mode)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={review.status} />
                  </TableCell>
                  <TableCell className="text-muted">{review.findingsCount}</TableCell>
                  <TableCell className="text-muted">{review.tokens.toLocaleString()}</TableCell>
                  <TableCell className="text-muted">{relativeTime(review.finishedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="px-5 py-4">
        <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
        <p className="mt-0.5 text-xs text-muted">{sub}</p>
      </CardContent>
    </Card>
  );
}