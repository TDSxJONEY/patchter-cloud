/** Severity → semantic tone mapping: a 5-step ramp from rose (critical)
 *  through orange/amber to sky and neutral, so adjacent levels stay visually
 *  distinct. Dot + label encodes the level redundantly. */

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SEVERITY_TONES: Record<string, string> = {
  critical: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  high: "border-orange-500/30 bg-orange-500/10 text-orange-400",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  low: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  info: "border-border bg-transparent text-muted",
};

export function SeverityBadge({ severity, className }: { severity: string; className?: string }) {
  const tone = SEVERITY_TONES[severity] ?? "border-border bg-transparent text-muted";
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 capitalize border bg-transparent font-medium", tone, className)}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {severity}
    </Badge>
  );
}