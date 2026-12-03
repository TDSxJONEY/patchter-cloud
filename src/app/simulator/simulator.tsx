"use client";

/** Interactive PR simulator: the three GitHub-native surfaces, tabbed. */

import { useState } from "react";
import { MessageSquareCode, MessagesSquare, Sparkles } from "lucide-react";
import { MermaidBlock } from "@/components/mermaid-block";
import { cn } from "@/components/ui";

const TABS = [
  { id: "review", label: "Sticky review", icon: Sparkles },
  { id: "diagram", label: "@patchter diagram", icon: MessageSquareCode },
  { id: "qa", label: "@patchter Q&A", icon: MessagesSquare },
] as const;

type TabId = (typeof TABS)[number]["id"];

const STICKY_REVIEW = `## ✅ Patchter review — success

## Walkthrough

This PR introduces intentionally flawed demo code to exercise Patchter's detection paths: eval on dynamic input, a bare except, a mutable default argument, and swallowed exceptions. The changes are self-contained to two small modules, with no migrations or interface changes. The README documents the seeded issues, so a reviewer's expectations are set correctly.

## Changes

| File | Summary |
|---|---|
| \`app/calc.py\` | Adds compute/divide/average helpers with the seeded eval, bare except, and mutable-default issues |
| \`app/report.py\` | Adds formatting helpers with a TODO marker and inconsistent dict schema |
| \`README.md\` | Documents the demo repo's purpose and the intended review flow |

## Findings

| Severity | File | Line | Category | Issue | Suggested fix |
|---|---|---|---|---|---|
| 🔴 high | \`app/calc.py\` | 15 | security | use of eval() on dynamically built strings | Avoid eval/exec; use ast.literal_eval |
| 🟠 medium | \`app/calc.py\` | 18 | maintainability | bare 'except:' catches everything incl. KeyboardInterrupt | Catch a specific exception |
| 🟡 low | \`app/report.py\` | 5 | correctness | summarize() returns inconsistent dict schemas | Return a consistent schema |

_Tip: Comment \`@patchter <question>\` to ask about any finding, \`@patchter diagram\` for a Mermaid flow diagram, or \`@patchter review\` to re-run._`;

const SAMPLE_DIAGRAM = `sequenceDiagram
    participant U as Reviewer
    participant G as GitHub App
    participant W as Web App (Vercel)
    participant A as Actions Runner
    participant E as Patchter Engine
    U->>G: opens pull request
    G->>W: pull_request webhook (HMAC-verified)
    W->>A: workflow_dispatch(job_id, exp, token)
    A->>W: GET /manifest (single-use capability)
    W-->>A: repo, PR, installation token, BYOK keys
    A->>E: pip install patchter==pinned && run
    E->>G: sticky PATCH comment + artifacts
    E->>W: POST /callback (status, findings, usage)`;

const SAMPLE_QA = `**@alice:** @patchter why is eval used in app.py?

### 🩹 Patchter answer

The \`eval\` call is in \`app/calc.py:15\`. It's **intentional** — the PR description states this branch contains deliberately flawed sample code to exercise Patchter's detection paths, and the README lists "\`eval()\` on dynamic input (security)" as one of the seeded issues. In production code this would be a \`high\` severity finding; here it is the point of the demo.`;

export function PrSimulator() {
  const [tab, setTab] = useState<TabId>("review");

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-2xl shadow-black/40">
      {/* fake PR chrome */}
      <div className="flex items-center gap-2 border-b border-border bg-surface-raised px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-rose-500/80" />
        <span className="h-3 w-3 rounded-full bg-amber-400/80" />
        <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
        <span className="ml-3 truncate font-mono text-xs text-muted">
          TDSxJONEY/pr-playground#1 — demo: intentionally flawed sample code
        </span>
      </div>

      {/* tabs */}
      <div className="flex gap-1 border-b border-border px-3 pt-3">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-medium transition-colors",
              tab === id
                ? "bg-surface-raised text-foreground"
                : "text-muted hover:text-foreground",
            )}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* body */}
      <div className="min-h-96 bg-background p-5">
        {tab === "review" && (
          <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-6 text-slate-200">
            {STICKY_REVIEW}
          </pre>
        )}
        {tab === "diagram" && (
          <MermaidBlock key={SAMPLE_DIAGRAM.length} code={SAMPLE_DIAGRAM} className="border-0 bg-transparent p-0" />
        )}
        {tab === "qa" && (
          <div className="space-y-3 text-sm leading-6 text-slate-200">
            <p className="rounded-lg rounded-tl-none bg-surface-raised px-3.5 py-2.5">
              <span className="font-medium text-accent">@alice</span> why is eval used in
              app.py?
            </p>
            <div className="whitespace-pre-wrap rounded-lg rounded-tr-none bg-surface-raised px-3.5 py-2.5">
              {SAMPLE_QA.split("\n").slice(2).join("\n")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}