import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SEVERITY_TONES: Record<string, string> = {
  critical: "text-destructive",
  high: "text-destructive",
  medium: "text-warning",
  low: "text-info",
  info: "text-faint",
};

export function SeverityBadge({ severity, className }: { severity: string; className?: string }) {
  const tone = SEVERITY_TONES[severity] ?? "text-faint";
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent bg-transparent", tone, className)}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {severity}
    </Badge>
  );
}