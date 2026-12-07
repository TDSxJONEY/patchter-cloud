"use client";

/** Run inspector: Output / Findings / Trace.
 *
 *  The old fourth tab was a download page for a link that already sat in the
 *  header, and every panel was wrapped in a card that read as a second surface
 *  level for no reason. This is one column of prose, findings and trace at one
 *  level, with the status, the run type and both outbound actions stated once
 *  at the top. The Download JSON tab is gone; the trace download button is the
 *  same /dashboard/reviews/[id]/trace link it always was. */

import { useState } from "react";
import Link from "next/link";
import { Check, Circle, Download, ExternalLink, MessageSquareText, SkipForward, Workflow, X } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { MermaidBlock } from "@/components/mermaid-block";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/patchter/empty-state";
import { ErrorState } from "@/components/patchter/error-state";
import { runTypeLabel, providerLabel } from "@/lib/trigger-label";
import { SeverityBadge } from "@/components/ui/severity-badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Finding = {
  file: string;
  line: number | null;
  severity: string;
  category: string;
  message: string;
  suggested_fix: string;
  evidence: string;
};

type TraceReport = {
  plan?: { rationale?: string; steps?: Array<{ description: string; tool: string }> };
  steps?: Array<{
    description: string;
    tool: string;
    status: string;
    attempts: number;
    error?: string;
  }>;
  changes?: Array<{ filename: string; status: string; additions: number; deletions: number }>;
  file_summaries?: Record<string, string>;
  summary?: string;
};

export type InspectorReview = {
  id: string;
  status: string;
  trigger: string;
  mode: string;
  summary: string | null;
  question: string | null;
  error: string | null;
  provider: string | null;
  llmCalls: number;
  tokens: number;
  startedAt: Date | null;
  finishedAt: Date | null;
  repoFullName: string;
  prNumber: number;
  prTitle: string;
  prHeadSha: string;
  findings: Finding[];
  trace: TraceReport | null;
};

/** Spec tab names. The Download JSON tab is gone — it was a second route to a
 *  link already in the header. */
const TABS = ["Output", "Findings", "Trace"] as const;
type Tab = (typeof TABS)[number];

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"];

/** The fence shape Markdown actually renders: the reply window shows that
 *  diagram itself, so the "Diagram" section below would duplicate it. */
const RENDERED_MERMAID_FENCE = /```mermaid\s*\n[\s\S]*?```/;

/** Extract the first ```mermaid fence from any text field (answers, summaries). */
function extractMermaid(text: string): string | null {
  const match = text.match(/```mermaid\s*([\s\S]*?)```/);
  return match ? match[1].trim() : null;
}

/** Wall-clock duration of the run. Only shown when both edges exist: a run
 *  still in flight has no finish, so there is nothing to measure. */
function formatDuration(startedAt: Date, finishedAt: Date): string {
  const seconds = Math.max(0, Math.floor((finishedAt.getTime() - startedAt.getTime()) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

const INTERACTIVE_EXPLANATION: Record<string, string> = {
  ask: "**Interactive Q&A runs don't produce findings.** This run answered a reviewer's question in the PR thread, grounded in the PR diff and the latest stored review. Trigger a PR review to see severity-ranked findings.",
  diagram: "**Diagram runs don't produce findings.** This run drew a Mermaid diagram on request and posted it to the PR thread. Trigger a PR review to see severity-ranked findings.",
};

function StepStatusIcon({ status }: { status: string }) {
  if (status === "completed") return <Check aria-hidden className="size-4 text-success" />;
  if (status === "failed") return <X aria-hidden className="size-4 text-destructive" />;
  if (status === "skipped") return <SkipForward aria-hidden className="size-4 text-warning" />;
  return <Circle aria-hidden className="size-4 text-faint" />;
}

export function ReviewInspector({ review }: { review: InspectorReview }) {
  const [tab, setTab] = useState<Tab>("Output");
  const traceMermaid = extractMermaid(JSON.stringify(review.trace ?? ""));
  const replyRendersDiagram = RENDERED_MERMAID_FENCE.test(review.summary ?? "");
  const mermaid = replyRendersDiagram ? null : traceMermaid;
  const githubUrl = `https://github.com/${review.repoFullName}/pull/${review.prNumber}`;
  const duration =
    review.startedAt && review.finishedAt
      ? formatDuration(review.startedAt, review.finishedAt)
      : null;

  // findings are ranked exactly as the table ranked them
  const ranked = [...review.findings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );
  const byFile = new Map<string, Finding[]>();
  for (const finding of ranked) {
    const group = byFile.get(finding.file) ?? [];
    group.push(finding);
    byFile.set(finding.file, group);
  }
  // comment runs answer in the thread, so a findings count there would
  // contradict the panel it labels
  const showFindingsCount = review.trigger !== "comment";
  const changes = review.trace?.changes ?? [];
  const fileSummaries = Object.entries(review.trace?.file_summaries ?? {});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[18px] font-semibold leading-6 tracking-[-0.01em]">
            {review.prTitle}
          </h1>
          {/* split rather than middot-joined: "title · head sha" is a banned
              meta string, and the ref is a value worth reading on its own line */}
          <p className="mt-1 font-mono text-xs leading-4 text-muted-foreground">
            {review.repoFullName}#{review.prNumber}
          </p>
          {review.prHeadSha ? (
            <p
              className="mt-0.5 font-mono text-xs leading-4 text-muted-foreground"
              title={review.prHeadSha}
            >
              {review.prHeadSha.slice(0, 10)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={review.status} />
          <Badge variant="outline">{runTypeLabel(review.trigger, review.mode)}</Badge>
          <Button asChild variant="outline" size="sm">
            <a href={githubUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              Open on GitHub
            </a>
          </Button>
          {/* The trace route serves `{}` when no trace was recorded, so an
              always-on download button offered an empty file. Show it only when
              there is a trace and say so when there is not. */}
          {review.trace ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/reviews/${review.id}/trace`}>
                <Download aria-hidden />
                Download trace
              </Link>
            </Button>
          ) : (
            <span className="text-xs leading-4 text-muted-foreground">No trace recorded</span>
          )}
        </div>
      </div>

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4 text-muted-foreground">
        <span className="font-mono">{review.provider ? providerLabel(review.provider) : "—"}</span>
        <span aria-hidden>·</span>
        <span className="tabular-nums">{review.llmCalls.toLocaleString()} LLM calls</span>
        <span aria-hidden>·</span>
        <span className="tabular-nums">{review.tokens.toLocaleString()} tokens</span>
        {duration ? (
          <>
            <span aria-hidden>·</span>
            <span className="tabular-nums">ran {duration}</span>
          </>
        ) : null}
      </p>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList>
          {TABS.map((item) => (
            <TabsTrigger key={item} value={item}>
              {item}
              {item === "Findings" && showFindingsCount ? (
                <span className="tabular-nums text-muted-foreground">
                  {review.findings.length}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="Output" className="space-y-6 pt-1">
          {/* the reason a run died belongs on the screen that says it produced
              nothing, next to the one action that shows where it died */}
          {review.error ? (
            <ErrorState
              cause="This run stopped before it produced output."
              message={review.error}
              action={
                <Button variant="outline" size="sm" onClick={() => setTab("Trace")}>
                  <Workflow aria-hidden />
                  Show the trace
                </Button>
              }
            />
          ) : null}

          {/* interactive runs: the question, then the rendered answer */}
          {review.trigger === "comment" && review.question ? (
            <blockquote className="border-l-2 border-border pl-4">
              <p className="flex items-center gap-2 text-xs leading-4 text-muted-foreground">
                <MessageSquareText aria-hidden className="size-4" />
                {review.mode === "ask" ? "Reviewer asked" : "Requested"}
              </p>
              <p className="mt-1.5 text-[13px] leading-5 text-foreground">{review.question}</p>
            </blockquote>
          ) : null}

          {review.summary ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">
                {review.trigger === "comment" ? "Patchter's reply" : "Walkthrough"}
              </h2>
              {/* prose at 72ch, code blocks out to 960px: the same document
                  carries both, and one measure for both makes either
                  unreadable */}
              <Markdown
                content={review.summary}
                className="max-w-[960px] [&_h2]:max-w-[72ch] [&_h3]:max-w-[72ch] [&_p]:max-w-[72ch] [&_ol]:max-w-[72ch] [&_ul]:max-w-[72ch]"
              />
            </section>
          ) : review.status === "queued" ? (
            <div className="rounded-lg border border-border p-4">
              <p className="text-[13px] leading-5 text-muted-foreground">
                This run is still queued — output appears here as soon as it finishes.
              </p>
              <p className="mt-1.5 text-xs leading-4 text-muted-foreground">
                The Trace tab shows what has been recorded so far.
              </p>
            </div>
          ) : review.trigger === "comment" && !review.error ? (
            <div className="rounded-lg border border-border p-4">
              <p className="text-[13px] leading-5 text-muted-foreground">
                No reply text was saved for this run. The answer was posted to the PR thread.
              </p>
              <a
                href={githubUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-[13px] leading-5 text-foreground underline underline-offset-4"
              >
                Open {review.repoFullName}#{review.prNumber} on GitHub
              </a>
            </div>
          ) : null}

          {mermaid ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">Diagram</h2>
              <MermaidBlock key={mermaid.length} code={mermaid} className="mt-2" />
            </section>
          ) : null}
        </TabsContent>

        <TabsContent value="Findings" className="pt-1">
          {review.trigger === "comment" ? (
            <div className="rounded-lg border border-border p-4">
              <p className="flex items-center gap-2 text-sm font-semibold leading-5">
                <MessageSquareText aria-hidden className="size-4 text-muted-foreground" />
                {runTypeLabel(review.trigger, review.mode)}
              </p>
              <Markdown
                content={
                  INTERACTIVE_EXPLANATION[review.mode] ??
                  "**This interactive run doesn't produce findings.**"
                }
                className="mt-2 max-w-[960px] [&_p]:max-w-[72ch]"
              />
            </div>
          ) : review.findings.length === 0 ? (
            <div className="rounded-lg border border-border">
              <EmptyState
                title="No findings recorded for this run."
                action={
                  <Button asChild variant="outline" size="sm">
                    <a href={githubUrl} target="_blank" rel="noreferrer">
                      Open the pull request
                    </a>
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="space-y-6">
              {[...byFile].map(([file, findings]) => (
                <section key={file}>
                  <h3
                    className="break-all font-mono text-xs leading-4 text-muted-foreground"
                    title={file}
                  >
                    {file}
                  </h3>
                  <ul className="mt-1 divide-y divide-border border-b border-border">
                    {findings.map((finding, index) => (
                      <li key={`${finding.file}-${finding.line}-${index}`} className="py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <SeverityBadge severity={finding.severity} />
                          {finding.line !== null ? (
                            <span className="font-mono text-xs leading-4 text-muted-foreground">
                              line {finding.line}
                            </span>
                          ) : null}
                          <span className="text-xs leading-4 text-muted-foreground">
                            {finding.category}
                          </span>
                        </div>
                        <p className="mt-1.5 max-w-[72ch] text-[13px] leading-5">{finding.message}</p>
                        {/* Evidence is the engine's own note about the finding —
                            there is no code-excerpt field, so it is labelled as
                            text and never presented as a fetched snippet. */}
                        {finding.evidence ? (
                          <div className="mt-2">
                            <p className="text-xs leading-4 font-medium text-faint">Evidence</p>
                            <p className="mt-1 break-all font-mono text-xs leading-4 text-muted-foreground">
                              {finding.evidence}
                            </p>
                          </div>
                        ) : null}
                        {finding.suggested_fix ? (
                          <div className="mt-2">
                            <p className="text-xs leading-4 font-medium text-faint">
                              Suggested fix
                            </p>
                            <p className="mt-1 max-w-[72ch] text-[13px] leading-5 text-muted-foreground">
                              {finding.suggested_fix}
                            </p>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="Trace" className="space-y-6 pt-1">
          {review.error ? (
            <p className="text-[13px] leading-5 text-destructive">{review.error}</p>
          ) : null}

          {review.trace?.plan?.rationale ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">Plan</h2>
              <p className="mt-1 max-w-[72ch] text-[13px] leading-5 text-muted-foreground">
                {review.trace.plan.rationale}
              </p>
            </section>
          ) : null}

          {/* interactive runs: show the request itself, then the model call */}
          {review.trigger === "comment" ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">Request</h2>
              <ul className="mt-1 divide-y divide-border border-y border-border">
                <li className="flex flex-wrap items-center gap-2 py-2.5">
                  <StatusBadge status="completed" />
                  <code className="font-mono text-xs leading-4 text-muted-foreground">
                    {runTypeLabel(review.trigger, review.mode)}
                  </code>
                  <span className="text-[13px] leading-5">
                    {review.mode === "ask"
                      ? `Answer: "${review.question ?? "question not recorded"}"`
                      : "Draw a Mermaid diagram of this PR"}
                  </span>
                </li>
                <li className="flex flex-wrap items-center gap-2 py-2.5">
                  <StatusBadge status="completed" />
                  <code className="font-mono text-xs leading-4 text-muted-foreground">llm</code>
                  <span className="text-[13px] leading-5">
                    {review.mode === "ask" ? "Grounded answer generated" : "Diagram generated"} via{" "}
                    {/* providerLabel, not the raw provider:model slug — the
                        header already says "NVIDIA NIM", so a row reading
                        "nvidia:stepfun-ai/step-5-preview" contradicts it. */}
                    {review.provider ? providerLabel(review.provider) : "the configured provider"}
                    {review.llmCalls > 0
                      ? ` · ${review.llmCalls} call${review.llmCalls === 1 ? "" : "s"}`
                      : ""}
                  </span>
                </li>
                <li className="flex flex-wrap items-center gap-2 py-2.5">
                  <StatusBadge status="completed" />
                  <code className="font-mono text-xs leading-4 text-muted-foreground">github</code>
                  <span className="text-[13px] leading-5">Reply posted to the PR thread</span>
                </li>
              </ul>
            </section>
          ) : (review.trace?.plan?.steps ?? review.trace?.steps ?? []).length > 0 ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">Steps</h2>
              <ul className="mt-1 divide-y divide-border border-y border-border">
                {(review.trace?.plan?.steps ?? review.trace?.steps ?? []).map((step, index) => {
                  const outcome = review.trace?.steps?.[index];
                  return (
                    <li key={`${step.description}-${index}`} className="py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StepStatusIcon status={outcome?.status ?? "pending"} />
                        <StatusBadge status={outcome?.status ?? "pending"} />
                        <code className="font-mono text-xs leading-4 text-muted-foreground">
                          {step.tool}
                        </code>
                        <span className="min-w-0 text-[13px] leading-5">{step.description}</span>
                      </div>
                      {outcome && outcome.attempts > 1 ? (
                        <p className="mt-1 text-xs leading-4 text-warning">
                          recovered after {outcome.attempts} attempts
                        </p>
                      ) : null}
                      {outcome?.error ? (
                        <p className="mt-1 text-xs leading-4 text-destructive">{outcome.error}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {changes.length > 0 ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">Changes</h2>
              <div className="mt-1 rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>File</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">+</TableHead>
                      <TableHead className="text-right">−</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {changes.map((change) => (
                      <TableRow key={change.filename}>
                        <TableCell
                          className="max-w-[280px] truncate font-mono text-xs"
                          title={change.filename}
                        >
                          {change.filename}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{change.status}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          +{change.additions.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          −{change.deletions.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          ) : null}

          {fileSummaries.length > 0 ? (
            <section>
              <h2 className="text-sm font-semibold leading-5">File summaries</h2>
              <dl className="mt-1 divide-y divide-border border-y border-border">
                {fileSummaries.map(([file, summary]) => (
                  <div key={file} className="py-2">
                    <dt className="break-all font-mono text-xs leading-4 text-muted-foreground">
                      {file}
                    </dt>
                    <dd className="mt-0.5 max-w-[72ch] text-[13px] leading-5">{summary}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {review.trigger !== "comment" && !review.trace ? (
            <p className="text-[13px] leading-5 text-muted-foreground">No trace recorded.</p>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}