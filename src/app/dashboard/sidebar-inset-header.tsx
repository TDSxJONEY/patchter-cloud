"use client";

/** Shell header, 48px: collapse toggle (the Ctrl+B hint lives in its
 *  tooltip), then the page title for the route. Client component: reads
 *  sidebar state via useSidebar() so the tooltip never contradicts the
 *  rail it describes. Detail routes carry their own heading, so no title
 *  is invented for them. */

import { usePathname } from "next/navigation";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/dashboard/reviews": "Runs",
  "/dashboard/repositories": "Repositories",
  "/dashboard/settings": "Settings",
};

export function SidebarInsetHeader() {
  const pathname = usePathname();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const title = TITLES[pathname];

  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-3 border-b border-sidebar-border bg-background/80 px-4 backdrop-blur">
      <Tooltip>
        <TooltipTrigger asChild>
          <SidebarTrigger />
        </TooltipTrigger>
        <TooltipContent side="bottom" align="start">
          {collapsed ? "Ctrl+B expands the sidebar" : "Ctrl+B collapses the sidebar"}
        </TooltipContent>
      </Tooltip>
      {title ? (
        <h1 className="truncate text-[18px] font-semibold leading-6 tracking-[-0.01em]">
          {title}
        </h1>
      ) : null}
    </header>
  );
}