import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  title: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-start gap-3 px-4 py-10", className)}>
      <p className="text-[13px] leading-5 text-muted-foreground">{title}</p>
      {action}
    </div>
  );
}