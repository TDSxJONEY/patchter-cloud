import { Skeleton } from "@/components/ui/skeleton";

const TABS = ["tab-output", "tab-findings", "tab-trace"];
const PARAGRAPHS = ["para-0", "para-1", "para-2"];

export default function ReviewDetailLoading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-20" />

      <div className="space-y-2">
        <Skeleton className="h-6 w-72 max-w-full" />
        <Skeleton className="h-4 w-56" />
      </div>

      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-16 rounded-sm" />
        <Skeleton className="h-5 w-20 rounded-sm" />
        <Skeleton className="ml-auto h-8 w-28 rounded-md" />
      </div>

      <div className="flex gap-4 border-b border-border">
        {TABS.map((tab) => (
          <Skeleton key={tab} className="h-7 w-20 rounded-none" />
        ))}
      </div>

      <div className="rounded-lg border border-border p-5">
        <div className="space-y-3">
          {PARAGRAPHS.map((para) => (
            <Skeleton key={para} className="h-4 w-full" />
          ))}
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}