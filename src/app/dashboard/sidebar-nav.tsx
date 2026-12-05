"use client";

/** Primary nav with active-route highlighting (client component: needs
 *  usePathname; the layout itself stays a server component for auth + data).
 *
 *  M2 hid "Repositories" behind a `routeReady: false` gate because the route
 *  did not exist yet and the nav must never ship a dead end. M3 ships
 *  /dashboard/repositories, so the gate comes off — the nav is exactly the four
 *  items the shell promises. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderGit2, History, LayoutDashboard, Settings } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/reviews", label: "Reviews", icon: History, exact: false },
  { href: "/dashboard/repositories", label: "Repositories", icon: FolderGit2, exact: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, exact: false },
] as const;

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <SidebarMenu>
      {NAV.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
              <Link href={item.href}>
                <item.icon />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}