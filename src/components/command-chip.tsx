"use client";

/** Copyable `@patchter ...` command chip — shared by the sidebar profile
 *  popover (Quickstart & PR Commands) and the repository rules pane so the
 *  command vocabulary renders identically everywhere. */

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CommandChip({
  command,
  className,
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      title={`Copy "${command}" to comment on a PR`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(command);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // clipboard blocked (http origin): select-style fallback is overkill here
        }
      }}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-xs text-muted transition-colors hover:border-accent/50 hover:text-accent",
        className,
      )}
    >
      {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
      {command}
    </button>
  );
}