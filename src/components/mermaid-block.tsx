"use client";

/** Client-side Mermaid rendering with a raw-source fallback.
 *
 * LLM-generated diagrams can be syntactically invalid — the failure mode that
 * matters is "shows the raw fence", never "renders a blank box". Mermaid is
 * dynamically imported so the ~1MB library only loads when a diagram is on
 * screen. Callers pass key={code} so a new diagram remounts instead of
 * resetting state in an effect (which React 19's lint rules reject). */

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

type RenderState =
  | { status: "rendering" }
  | { status: "ok"; svg: string }
  | { status: "raw"; error: string };

export function MermaidBlock({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const [state, setState] = useState<RenderState>({ status: "rendering" });
  const [retryKey, setRetryKey] = useState(0);
  // unique per component instance: mermaid.render requires a unique DOM id
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    let cancelled = false;
    async function render() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "strict",
        });
        const { svg } = await mermaid.render(`mmd-${reactId}-${retryKey}`, code);
        if (!cancelled) setState({ status: "ok", svg });
      } catch (renderError) {
        if (!cancelled) {
          // degrade to source, never a blank box
          setState({ status: "raw", error: String(renderError).slice(0, 160) });
        }
      }
    }
    void render();
    return () => {
      cancelled = true;
    };
  }, [code, retryKey, reactId]);

  if (state.status === "raw") {
    return (
      <div className={cn("space-y-2", className)}>
        <div className="flex items-center gap-2 text-xs text-warning">
          <span>⚠ diagram source did not render — showing raw Mermaid</span>
          <span className="text-muted-foreground" title={state.error}>{state.error.slice(0, 120)}</span>
          <button
            type="button"
            onClick={() => {
              setState({ status: "rendering" });
              setRetryKey((key) => key + 1);
            }}
            className="underline hover:text-foreground"
          >
            retry
          </button>
        </div>
        <pre className="overflow-x-auto rounded-lg border border-border bg-surface-raised p-3 text-xs text-muted-foreground">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  if (state.status !== "ok") {
    return (
      <div
        className={cn(
          "flex h-40 items-center justify-center rounded-lg border border-border bg-surface-raised text-sm text-muted-foreground",
          className,
        )}
      >
        rendering diagram…
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-lg border border-border bg-surface-raised p-4 [&_svg]:mx-auto [&_svg]:max-w-full",
        className,
      )}
      // mermaid.render returns a sanitized <svg> string; securityLevel "strict"
      // blocks HTML labels. Rendered as markup because SVG can't be a child.
      dangerouslySetInnerHTML={{ __html: state.svg }}
    />
  );
}