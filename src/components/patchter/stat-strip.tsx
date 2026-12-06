// import type { ReactNode } from "react";
// import { cn } from "@/lib/utils";

// export type StatStripStat = {
//   label: string;
//   value: string;
//   caption?: string;
//   meter?: ReactNode;
// };

// export function StatStrip({
//   stats,
//   className,
// }: {
//   stats: readonly StatStripStat[];
//   className?: string;
// }) {
//   return (
//     <div
//       className={cn(
//         "flex flex-col overflow-hidden rounded-lg border border-border bg-card sm:flex-row",
//         className,
//       )}
//     >
//       {stats.map((stat) => (
//         <div
//           key={stat.label}
//           className="flex min-h-[88px] flex-1 flex-col border-t border-border px-4 py-3 first:border-t-0 sm:border-t-0 sm:border-l sm:first:border-l-0"
//         >
//           <p className="text-xs font-medium leading-4 text-faint">{stat.label}</p>
//           <div className="mt-2 space-y-1.5">
//             <p className="text-xl font-semibold leading-7 tabular-nums">
//               {stat.value}
//               {stat.caption ? (
//                 <span className="ml-1.5 text-xs font-normal leading-4 text-muted-foreground">
//                   {stat.caption}
//                 </span>
//               ) : null}
//             </p>
//             {stat.meter}
//           </div>
//         </div>
//       ))}
//     </div>
//   );
// }

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatStripStat = {
  label: string;
  value: string;
  caption?: string;
  meter?: ReactNode;
};

export function StatStrip({
  stats,
  className,
}: {
  stats: readonly StatStripStat[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-border bg-card sm:flex-row",
        className,
      )}
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex min-h-[88px] flex-1 flex-col border-t border-border px-4 py-3 first:border-t-0 sm:border-t-0 sm:border-l sm:first:border-l-0"
        >
          <p className="text-xs font-medium leading-4 text-faint">{stat.label}</p>
          <div className="mt-2 space-y-1.5">
            <p className="text-xl font-semibold leading-7 tabular-nums">
              {stat.value}
              {stat.caption ? (
                <span className="ml-1.5 whitespace-nowrap text-xs font-normal leading-4 text-muted-foreground">
                  {stat.caption}
                </span>
              ) : null}
            </p>
            {stat.meter}
          </div>
        </div>
      ))}
    </div>
  );
}
