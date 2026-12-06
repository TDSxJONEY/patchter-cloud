"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CommandChip({
  command,
  className,
}: {
  command: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  return (
    <button
      type="button"
      title={
        state === "failed"
          ? "Copy failed — select the command text manually"
          : `Copy "${command}" to comment on a PR`
      }
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(command);
          setState("copied");
          window.setTimeout(() => setState("idle"), 1500);
        } catch {
          setState("failed");
          window.setTimeout(() => setState("idle"), 2500);
        }
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 font-mono text-xs text-foreground transition-colors hover:bg-accent",
        state === "failed" && "border-destructive/50 text-destructive",
        className,
      )}
    >
      {state === "copied" ? (
        <Check size={12} className="text-success" />
      ) : state === "failed" ? (
        <AlertTriangle size={12} />
      ) : (
        <Copy size={12} className="text-muted-foreground" />
      )}
      {command}
      {state === "failed" ? <span className="font-sans">copy failed</span> : null}
    </button>
  );
}
