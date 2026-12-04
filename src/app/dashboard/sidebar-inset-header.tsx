"use client";

/** Inset header: the collapse trigger + a hint that states what Ctrl+B will
 *  actually do in the current state. Client component: reads sidebar state
 *  via useSidebar() so the copy never contradicts the rail it describes. */

import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";

export function SidebarInsetHeader() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b border-sidebar-border bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger />
      <span className="text-xs text-muted-foreground">
        {collapsed ? "Ctrl+B expands the sidebar" : "Ctrl+B collapses the sidebar"}
      </span>
    </header>
  );
}