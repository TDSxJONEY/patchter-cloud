"use client";


/** Review Inspector: Rendered Output / Findings / Execution Trace / Download. */

import { useState } from "react";
import { Check, Circle, Download, MessageSquareText, SkipForward, Workflow, X } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { MermaidBlock } from "@/components/mermaid-block";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

/** Spec tab names. "The comment" was internal vocabulary — a reviewer looking
 *  for what Patchter actually produced reaches for "Rendered Output", and
 *  "Metadata" for "Download JSON" once the panel is a run record + download. */
const TABS = ["Rendered Output", "Findings", "Execution Trace", "Download JSON"] as const;
type Tab = (typeof TABS)[number];

/** Extract the first ```mermaid fence from any text field (answers, summaries). */
function extractMermaid(text: string): string | null {
  const match = text.match(/```mermaid\s*([\s\S]*?)```/);
  return match ? match[1].trim() : null;
}

/** UTC timestamp for the run record — displayed in UTC because the quota day
 *  and every usage row are UTC, so mixing local times here would misreport. */
function formatTimestamp(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

const INTERACTIVE_EXPLANATION: Record<string, string> = {
  ask: "**Interactive Q&A runs don't produce findings.** This run answered a reviewer's question in the PR thread, grounded in the PR diff and the latest stored review. Trigger a PR review to see severity-ranked findings.",
  diagram: "**Diagram runs don't produce findings.** This run drew a Mermaid diagram on request and posted it to the PR thread. Trigger a PR review to see severity-ranked findings.",
};

export function ReviewInspector({ review }: { review: InspectorReview }) {
  const [tab, setTab] = useState<Tab>("Rendered Output");
  const mermaid = extractMermaid(JSON.stringify(review.trace ?? "") + (review.summary ?? ""));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {review.repoFullName}#{review.prNumber}
          </h1>
          {/* split rather than middot-joined: "title · head sha" is a banned
                meta string, and the sha is a value worth reading on its own line */}
          <p className="mt-1 text-sm text-muted">{review.prTitle}</p>
          {review.prHeadSha ? (
            <p className="mt-0.5 text-xs text-muted">
              Head commit{" "}
              <code className="font-mono text-xs">{review.prHeadSha.slice(0, 10)}</code>
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={review.status} />
          <Badge variant={review.trigger === "comment" ? "default" : "outline"}>{runTypeLabel(review.trigger, review.mode)}</Badge>
          <a
            href={`/dashboard/reviews/${review.id}/trace`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-raised"
          >
            <Download size={13} /> trace.json
          </a>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList className="h-auto gap-1 border-b border-border bg-transparent p-0">
          {TABS.map((item) => (
            <TabsTrigger
              key={item}
              value={item}
              className="rounded-none border-b-2 border-transparent px-4 py-2.5 text-sm font-medium data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              {item}
            </TabsTrigger>
          ))}
        </TabsList>

      <TabsContent value="Rendered Output">
        {/* elevated #1C1C1F surface with a #27272A border, per the spec — the
            panel needs to read as a distinct layer from the canvas */}
        <Card>
          <CardContent className="space-y-5 px-5 py-5">
          {/* interactive runs: show the question, then the rendered answer */}
          {review.trigger === "comment" && review.question ? (
            <div className="rounded-lg border border-border bg-surface-raised px-4 py-3">
              <p className="flex items-center gap-2 text-xs text-muted">
                <MessageSquareText size={13} className="text-accent" />
                {review.mode === "ask" ? "Reviewer asked" : "Requested"}
              </p>
              <p className="mt-1.5 text-sm text-zinc-200">{review.question}</p>
            </div>
          ) : null}

          {/* The default tab must never be an empty card: a queued or failed run has
              no summary, and landing on a blank panel is the one state with no
              recovery path. Say what happened and where the answer lives. */}
          {review.summary ? (
            <section>
              <h2 className="text-sm font-semibold text-foreground">
                {review.trigger === "comment" ? "Patchter's reply" : "Walkthrough"}
              </h2>
              <Markdown content={review.summary} className="mt-2" />
            </section>
          ) : review.status === "queued" ? (
            <div className="rounded-lg border border-border bg-surface p-5 text-sm">
              <p className="text-muted">
                This run is still queued — output appears here as soon as it finishes.
              </p>
              <p className="mt-2 text-xs text-muted">
                Last activity is shown in the header above; the Execution Trace tab shows
                what has been recorded so far.
              </p>
            </div>
          ) : review.status === "failed" ? (
            <div className="rounded-lg border border-border border-rose-500/30 bg-rose-500/5 p-5 text-sm">
              <p className="text-muted">
                This run stopped before producing a review. The reason is on the Execution
                Trace tab.
              </p>
              {/* a button, not a <Link>: the tab is component state, and a link
                  to this same URL would leave the user exactly where they
                  already are — a recovery path that does nothing is worse than
                  no offer at all */}
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setTab("Execution Trace")}
              >
                <Workflow size={13} /> Show the Execution Trace
              </Button>
            </div>
          ) : review.trigger === "comment" ? (
            /* rounded-lg, not rounded-xl: an inner block must step down from the
               card it sits in, or the two radii collide visually */
            <div className="rounded-lg border border-border bg-surface p-5 text-sm">
              <p className="text-muted">
                No reply text persisted for this run. The answer was posted to the PR thread
                — open it there, or download{" "}
                <code className="rounded bg-surface-raised px-1 py-0.5 font-mono text-xs text-muted">
                  trace.json
                </code>{" "}
                from the Download JSON tab for the run record.
              </p>
              <a
                href={`https://github.com/${review.repoFullName}/pull/${review.prNumber}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-accent hover:underline"
              >
                Open {review.repoFullName}#{review.prNumber} on GitHub ↗
              </a>
            </div>
          ) : null}

          {review.trace?.changes?.length ? (
            <section>
              <h2 className="text-sm font-semibold text-foreground">Changes</h2>
              <div className="mt-2 overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted">
                      <th className="px-4 py-2">File</th>
                      <th className="px-4 py-2">Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {review.trace.changes.map((change) => (
                      <tr key={change.filename} className="border-b border-border/50">
                        <td className="px-4 py-2 font-mono text-xs">{change.filename}</td>
                        <td className="px-4 py-2 text-muted">
                          {review.trace?.file_summaries?.[change.filename] ??
                            `${change.status} · +${change.additions} / −${change.deletions}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {mermaid ? (
            <section>
              <h2 className="text-sm font-semibold text-foreground">Diagram</h2>
              <MermaidBlock key={mermaid.length} code={mermaid} className="mt-2" />
            </section>
          ) : null}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="Findings">
        <Card>
          <CardContent className="px-5 py-5">
          {review.trigger === "comment" ? (
            <div className="rounded-lg border border-border bg-surface-raised p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <MessageSquareText size={13} className="text-accent" />
                {runTypeLabel(review.trigger, review.mode)}
              </p>
              <Markdown
                content={
                  INTERACTIVE_EXPLANATION[review.mode] ??
                  "**This interactive run doesn't produce findings.**"
                }
                className="mt-2"
              />
            </div>
          ) : (
          /* table-fixed with explicit column widths: the Issue and Fix cells hold
             engine output containing unbreakable URL tokens, so an auto-layout
             table's min-content width pushed the whole grid past the card and
             the Fix column fell off the edge entirely. Fixed widths plus
             break-words make the table fit instead of relying on a scrollbar
             that is nearly invisible on this surface. */
          <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full table-fixed text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                {/* 120px, not 84: "correctness" is the shortest real value and 84px of
                  fixed width left 52px of content space, which shattered it
                  mid-word at every viewport. Issue and Fix auto-size and have
                  the room to give. */}
                <th className="w-[80px] px-4 py-2">Severity</th>
                <th className="w-[140px] px-4 py-2">File</th>
                <th className="w-[40px] px-4 py-2">Line</th>
                <th className="w-[120px] px-4 py-2">Category</th>
                <th className="px-4 py-2">Issue</th>
                <th className="px-4 py-2">Fix</th>
              </tr>
            </thead>
            <tbody>
              {review.findings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">
                    No findings recorded.
                  </td>
                </tr>
              ) : (
                [...review.findings]
                  .sort(
                    (a, b) =>
                      ["critical", "high", "medium", "low", "info"].indexOf(a.severity) -
                      ["critical", "high", "medium", "low", "info"].indexOf(b.severity),
                  )
                  .map((finding, index) => (
                    <tr key={`${finding.file}-${finding.line}-${index}`} className="border-b border-border/50">
                      <td className="px-4 py-2">
                        <SeverityBadge severity={finding.severity} />
                      </td>
                      <td className="break-all px-4 py-2 font-mono text-xs">{finding.file}</td>
                      <td className="px-4 py-2 text-muted">{finding.line ?? "—"}</td>
                      <td className="break-words px-4 py-2 text-muted">{finding.category}</td>
                      {/* break-words, not overflow-wrap:anywhere — the latter shatters ordinary
                          prose into one fragment per line once the column is
                          narrow. Anywhere is reserved for the evidence block's
                          unbreakable URL tokens, where it is the only option. */}
                      <td className="break-words px-4 py-2">
                        {finding.message}
                        {finding.evidence ? (
                          <div className="mt-1 break-all font-mono text-xs text-muted">
                            {finding.evidence}
                          </div>
                        ) : null}
                      </td>
                      <td className="break-words px-4 py-2 text-muted">
                        {finding.suggested_fix}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
          </div>
        )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="Execution Trace">
        <Card>
          <CardContent className="space-y-4 px-5 py-5">
          {review.error ? (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {review.error}
            </p>
          ) : null}
          {review.trace?.plan?.rationale ? (
            <p className="text-sm text-muted">
              <span className="font-medium text-foreground">Plan —</span> {review.trace.plan.rationale}
            </p>
          ) : null}

          {/* interactive runs: show the request itself, then the model call */}
          {review.trigger === "comment" ? (
            <div className="divide-y divide-border rounded-lg border border-border">
              <div className="px-4 py-3 text-sm">
                <Workflow size={13} className="mr-2 inline text-accent" />
                <code className="mr-2 rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-muted">
                  {runTypeLabel(review.trigger, review.mode)}
                </code>
                {review.mode === "ask"
                  ? `Answer: "${review.question ?? "question not recorded"}"`
                  : "Draw a Mermaid diagram of this PR"}
              </div>
              <div className="px-4 py-3 text-sm">
                <span className="mr-2">✅</span>
                <code className="mr-2 rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-muted">
                  llm
                </code>
                {review.mode === "ask" ? "Grounded answer generated" : "Diagram generated"} via{" "}
                {/* providerLabel, not the raw provider:model slug — the Metadata
                    tab on the same run already says "NVIDIA NIM", so a Trace row
                    reading "nvidia:stepfun-ai/step-5-preview" contradicts it.
                    providerLabel returns "pending" for null, so the null case is
                    handled separately to keep the prose fallback. */}
                {review.provider ? providerLabel(review.provider) : "the configured provider"}
                {review.llmCalls > 0 ? ` · ${review.llmCalls} call${review.llmCalls === 1 ? "" : "s"}` : ""}
              </div>
              <div className="px-4 py-3 text-sm">
                <span className="mr-2">✅</span>
                <code className="mr-2 rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-muted">
                  github
                </code>
                Reply posted to the PR thread
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {(review.trace?.plan?.steps ?? review.trace?.steps ?? []).map((step, index) => {
                const outcome = review.trace?.steps?.[index];
                return (
                  <div key={`${step.description}-${index}`} className="px-4 py-3 text-sm">
                    <span className="mr-2">
                      {outcome?.status === "completed" ? (
                        <Check size={13} className="mr-2 inline text-emerald-400" />
                      ) : outcome?.status === "failed" ? (
                        <X size={13} className="mr-2 inline text-rose-400" />
                      ) : outcome ? (
                        <SkipForward size={13} className="mr-2 inline text-amber-400" />
                      ) : (
                        <Circle size={13} className="mr-2 inline text-muted" />
                      )}
                    </span>
                    <code className="mr-2 rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-muted">
                      {step.tool}
                    </code>
                    {step.description}
                    {outcome && outcome.attempts > 1 ? (
                      <span className="ml-2 text-xs text-amber-400">
                        recovered after {outcome.attempts} attempts
                      </span>
                    ) : null}
                    {outcome?.error ? (
                      <div className="ml-7 mt-1 text-xs text-rose-400">{outcome.error}</div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          {review.trigger !== "comment" && !review.trace ? (
            <p className="text-sm text-muted">No trace recorded.</p>
          ) : null}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="Download JSON">
        <Card>
          <CardContent className="space-y-4 px-5 py-5">
          <p className="text-sm text-muted">
            The full structured run — plan, every step outcome, findings, usage, and the
            report the engine produced on the runner.
          </p>
          {/* The trace route serves `{}` when no trace was recorded, so the old
                always-on button offered a download that produced an empty file.
                Show the button only when there is a trace, and say so when
                there isn't — the Execution Trace panel still describes what is
                known. */}
          {review.trace ? (
            <div className="flex flex-wrap gap-3">
              <a
                href={`/dashboard/reviews/${review.id}/trace`}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:bg-accent-strong"
              >
                <Download size={14} /> Download trace.json
              </a>
            </div>
          ) : (
            <p className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm text-muted">
              No trace was recorded for this run — the Execution Trace tab shows what is
              known.
            </p>
          )}
          <dl className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
            <Meta label="Review id" value={review.id.slice(-8)} mono />
            <Meta label="Provider" value={providerLabel(review.provider)} mono />
            <Meta label="LLM calls" value={String(review.llmCalls)} />
            <Meta label="Tokens" value={review.tokens.toLocaleString()} />
            {/* the M2 council's point: this is the one screen that most needs
                "when did this run happen", and it never said. Same
                finishedAt ?? createdAt fallback the list rows use, so an
                unfinished run shows when it was created rather than a dash. */}
            <Meta
              label="Started"
              value={review.startedAt ? formatTimestamp(review.startedAt) : "not started"}
            />
            <Meta
              label="Finished"
              value={
                review.finishedAt
                  ? formatTimestamp(review.finishedAt)
                  : review.startedAt
                    ? "still running"
                    : "queued"
              }
            />
          </dl>
          </CardContent>
        </Card>
      </TabsContent>
      </Tabs>
    
    </div>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  // inline label/value with a fixed label column so every row shares one gridline
  return (
    <div className="flex items-baseline gap-3">
      <dt className="w-20 shrink-0 text-xs text-muted">{label}</dt>
      <dd className={`min-w-0 ${mono ? "font-mono text-xs" : "text-sm"}`}>{value}</dd>
    </div>
  );
}
