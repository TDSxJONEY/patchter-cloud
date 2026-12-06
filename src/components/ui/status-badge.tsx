import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_TONES: Record<string, string> = {
  success: "text-success",
  completed: "text-success",
  partial: "text-warning",
  running: "text-info",
  dispatched: "text-info",
  queued: "text-faint",
  failed: "text-destructive",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_TONES[status] ?? "text-faint";
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent bg-transparent", tone, className)}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {status}
    </Badge>
  );
}