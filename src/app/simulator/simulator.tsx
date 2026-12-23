"use client";

/** Interactive PR simulator: the three GitHub-native surfaces, tabbed. */

import { useState } from "react";
import { MessageSquareCode, MessagesSquare, Sparkles } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { MermaidBlock } from "@/components/mermaid-block";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "review", label: "PR review", icon: Sparkles },
  { id: "diagram", label: "@patchter diagram", icon: MessageSquareCode },
  { id: "qa", label: "@patchter Q&A", icon: MessagesSquare },
] as const;

type TabId = (typeof TABS)[number]["id"];

const STICKY_REVIEW = `## Patchter review — success

## Walkthrough

This PR introduces intentionally flawed demo code to exercise Patchter's detection paths: eval on dynamic input, a bare except, a mutable default argument, and swallowed exceptions. The changes are self-contained to two small modules, with no migrations or interface changes.

## Changes

| File | Summary |
|---|---|
| \`app/calc.py\` | Adds compute/divide/average helpers with the seeded eval, bare except, and mutable-default issues |
| \`app/report.py\` | Adds formatting helpers with a TODO marker and an inconsistent dict schema |
| \`README.md\` | Documents the demo repo's purpose and the intended review flow |

## Findings

| Severity | File | Line | Category | Issue | Suggested fix |
|---|---|---|---|---|---|
| high | \`app/calc.py\` | 15 | security | use of eval() on dynamically built strings | Avoid eval/exec; use ast.literal_eval |
| medium | \`app/calc.py\` | 18 | maintainability | bare except catches everything incl. KeyboardInterrupt | Catch a specific exception |
| low | \`app/report.py\` | 5 | correctness | summarize() returns inconsistent dict schemas | Return a consistent schema |

_Tip: Comment \`@patchter <question>\` to ask about any finding, \`@patchter diagram\` for a Mermaid flow diagram, or \`@patchter review\` to re-run._`;

const SAMPLE_DIAGRAM = `sequenceDiagram
    participant U as Reviewer
    participant G as GitHub App
    participant W as Web App
    participant A as Actions Runner
    participant E as Patchter Engine
    U->>G: opens pull request
    G->>W: pull_request webhook (HMAC-verified)
    W->>A: workflow_dispatch(job_id, exp)
    A->>W: GET /manifest (single-use capability)
    W-->>A: repo, PR, installation token, BYOK keys
    A->>E: pip install patchter==pinned && run
    E->>G: sticky PATCH comment + artifacts
    E->>W: POST /callback (status, findings, usage)`;

const SAMPLE_QA_QUESTION = "@patchter why is eval used in app.py?";

const SAMPLE_QA_REPLY = `**Patchter's answer**

The \`eval\` call is in \`app/calc.py:15\`, not \`app.py\` (which doesn't exist in this PR). It's **intentional** — the PR description states this branch contains deliberately flawed sample code to exercise Patchter's detection paths.

In production code this would be a \`high\` severity finding; here it is the point of the demo.`;

export function PrSimulator() {
  const [tab, setTab] = useState<TabId>("review");

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-2xl shadow-black/40">
      {/* fake PR chrome */}
      <div className="flex items-center gap-2 border-b border-border bg-surface-raised px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-rose-500/80" />
        <span className="h-3 w-3 rounded-full bg-amber-400/80" />
        <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
        <span className="ml-3 truncate font-mono text-xs text-muted-foreground">
          TDSxJONEY/pr-playground#1 — demo: intentionally flawed sample code
        </span>
      </div>

      {/* tabs */}
      <div role="tablist" aria-label="Review preview" className="grid grid-cols-3 gap-1 border-b border-border px-2 pt-3 sm:px-3">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`preview-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(event) => {
              const index = TABS.findIndex((item) => item.id === id);
              const next = event.key === "ArrowRight" ? (index + 1) % TABS.length
                : event.key === "ArrowLeft" ? (index - 1 + TABS.length) % TABS.length
                  : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : -1;
              if (next < 0) return;
              event.preventDefault();
              setTab(TABS[next].id);
              const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              buttons?.[next]?.focus();
            }}
            className={cn(
              "flex min-w-0 items-center justify-center gap-1.5 rounded-t-lg px-1 py-2 text-xs font-medium transition-colors sm:px-3",
              tab === id
                ? "bg-surface-raised text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon size={13} className="hidden shrink-0 sm:block" aria-hidden />
            <span className="sm:hidden">{id === "review" ? "PR review" : id === "diagram" ? "Diagram" : "Q&A"}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* body — fixed height with internal scroll so all 3 tab states fit the viewport */}
      <div id={`preview-${tab}`} role="tabpanel" className="max-h-[560px] min-h-96 overflow-y-auto bg-background p-3 sm:p-5">
        {tab === "review" && (
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground sm:hidden">Scroll tables sideways to see every column.</p>
            <Markdown content={STICKY_REVIEW} className="text-xs" />
          </div>
        )}
        {tab === "diagram" && (
          <MermaidBlock key={SAMPLE_DIAGRAM.length} code={SAMPLE_DIAGRAM} className="border-0 bg-transparent p-0" />
        )}
        {tab === "qa" && (
          <div className="space-y-3">
            <div className="flex justify-start">
              <p className="max-w-[85%] rounded-lg rounded-tl-none bg-surface-raised px-3.5 py-2.5 text-sm text-zinc-200">
                <span className="font-medium text-accent">@alice</span>{" "}
                {SAMPLE_QA_QUESTION.replace("@patchter", "")}
              </p>
            </div>
            <Markdown
              content={SAMPLE_QA_REPLY}
              className="rounded-lg rounded-tr-none border border-border bg-surface px-3.5 py-2.5"
            />
          </div>
        )}
      </div>
    </div>
  );
}
