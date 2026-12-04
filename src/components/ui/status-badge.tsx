/** Status → semantic tone mapping (emerald success · sky running · rose
 *  failed · amber partial/suspended · neutral queued). One dot + label so the
 *  level reads without relying on color alone. */

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_TONES: Record<string, string> = {
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  running: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  failed: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  partial: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  suspended: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  queued: "border-border bg-transparent text-muted",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_TONES[status] ?? "border-border bg-transparent text-muted";
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 capitalize border bg-transparent font-medium", tone, className)}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </Badge>
  );
}