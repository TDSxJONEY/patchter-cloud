/** Severity → badge tone mapping for finding rows. */

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SEVERITY_ICONS: Record<string, string> = {
  critical: "🔥",
  high: "🔴",
  medium: "🟠",
  low: "🟡",
  info: "ℹ️",
};

export function SeverityBadge({ severity, className }: { severity: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn("gap-1 border-border font-medium", className)}>
      <span aria-hidden>{SEVERITY_ICONS[severity] ?? "•"}</span>
      {severity}
    </Badge>
  );
}