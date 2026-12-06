// "use client";

// /** Copyable `@patchter ...` command chip — shared by the sidebar profile
//  *  popover (Quickstart & PR Commands) and the repository rules pane so the
//  *  command vocabulary renders identically everywhere. */

// import { useState } from "react";
// import { AlertTriangle, Check, Copy } from "lucide-react";
// import { cn } from "@/lib/utils";

// export function CommandChip({
//   command,
//   className,
// }: {
//   command: string;
//   className?: string;
// }) {
//   // "idle" | "copied" | "failed": a clipboard denial (insecure origin, denied
//   // permission) must not be a silent no-op — the user clicked an action and
//   // deserves to know it did nothing and how to recover.
//   const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

//   return (
//     <button
//       type="button"
//       title={
//         state === "failed"
//           ? "Copy failed — select the command text manually"
//           : `Copy "${command}" to comment on a PR`
//       }
//       onClick={async () => {
//         try {
//           await navigator.clipboard.writeText(command);
//           setState("copied");
//           window.setTimeout(() => setState("idle"), 1500);
//         } catch {
//           setState("failed");
//           window.setTimeout(() => setState("idle"), 2500);
//         }
//       }}
//       className={cn(
//         "inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-xs transition-colors hover:border-accent/50 hover:text-accent",
//         state === "idle" && "text-muted",
//         state === "failed" && "border-rose-500/40 text-rose-400",
//         className,
//       )}
//     >
//       {state === "copied" ? (
//         <Check size={11} className="text-emerald-400" />
//       ) : state === "failed" ? (
//         <AlertTriangle size={11} />
//       ) : (
//         <Copy size={11} />
//       )}
//       {command}
//       {state === "failed" ? <span className="font-sans">copy failed</span> : null}
//     </button>
//   );
// }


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
