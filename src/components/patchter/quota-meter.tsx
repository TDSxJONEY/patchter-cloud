import { Progress } from "@/components/ui/progress";

export type QuotaMeterProps = {
  used: number;
  limit: number;
  tier: "free" | "byok";
  className?: string;
};

export function QuotaMeter({ used, limit, tier, className }: QuotaMeterProps) {
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const tierLabel = tier === "free" ? "Free tier" : "Your keys";

  return (
    <Progress
      value={percent}
      aria-label={`${tierLabel}: ${used} of ${limit} daily reviews used`}
      className={className}
    />
  );
}