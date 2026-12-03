/** Status → shadcn badge variant mapping for the run-status vocabulary. */

import { Badge, badgeVariants } from "@/components/ui/badge";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const STATUS_VARIANTS: Record<string, VariantProps<typeof badgeVariants>["variant"]> = {
  success: "default", // primary/accent = good
  partial: "secondary",
  failed: "destructive",
  queued: "outline",
  running: "secondary",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const variant = STATUS_VARIANTS[status] ?? "outline";
  return (
    <Badge variant={variant} className={cn("capitalize", className)}>
      {status}
    </Badge>
  );
}