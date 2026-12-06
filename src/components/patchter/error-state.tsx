import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ErrorStateProps = {
  cause: string;
  message?: string | null;
  action?: ReactNode;
  className?: string;
};

export function ErrorState({ cause, message, action, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-destructive/40 px-4 py-5",
        className,
      )}
    >
      <p className="flex items-center gap-2 text-[13px] leading-5">
        <AlertCircle className="size-4 shrink-0 text-destructive" aria-hidden />
        {cause}
      </p>
      {action}
      {message ? (
        <details className="w-full">
          <summary className="cursor-pointer select-none text-xs leading-4 text-muted-foreground">
            Details
          </summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-background p-3 font-mono text-xs leading-4 text-muted-foreground">
            {message}
          </pre>
        </details>
      ) : null}
    </div>
  );
}