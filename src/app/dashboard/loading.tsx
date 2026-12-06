import { Skeleton } from "@/components/ui/skeleton";

const STATS = ["Reviews today", "Runs", "Tokens", "Active repos"];
const RUN_ROWS = ["run-0", "run-1", "run-2", "run-3", "run-4", "run-5"];
const ATTENTION_ROWS = ["attention-0", "attention-1"];
const COMMANDS = ["review", "diagram", "ask"];

export default function DashboardLoading() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-card sm:flex-row">
        {STATS.map((label) => (
          <div
            key={label}
            className="flex min-h-[88px] flex-1 flex-col border-t border-border px-4 py-3 first:border-t-0 sm:border-t-0 sm:border-l sm:first:border-l-0"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-7 w-16" />
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <div className="divide-y divide-border rounded-lg border border-border">
          {ATTENTION_ROWS.map((key) => (
            <div key={key} className="flex h-12 items-center gap-3 px-4">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="ml-auto h-4 w-16" />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <div className="divide-y divide-border rounded-lg border border-border">
          {RUN_ROWS.map((key) => (
            <div key={key} className="flex h-12 items-center gap-3 px-4">
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="ml-auto h-4 w-14" />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <div className="flex flex-wrap gap-2">
          {COMMANDS.map((command) => (
            <Skeleton key={command} className="h-7 w-32 rounded-md" />
          ))}
        </div>
      </section>
    </div>
  );
}