"use client";

/** Primary nav with active-route highlighting (client component: needs
 *  usePathname; the layout itself stays a server component for auth + data).
 *
 *  `routeReady: false` hides an item whose page does not exist yet, so the nav
 *  can never ship a dead end. M2 removed the repository table from /dashboard
 *  but /dashboard/repositories itself lands in M3 — publishing that href now
 *  would send every click to a bare 404. M3 deletes this flag. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderGit2, History, LayoutDashboard, Settings } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true, routeReady: true },
  { href: "/dashboard/reviews", label: "Reviews", icon: History, exact: false, routeReady: true },
  {
    href: "/dashboard/repositories",
    label: "Repositories",
    icon: FolderGit2,
    exact: false,
    routeReady: false, // restored in M3 alongside the page itself
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    icon: Settings,
    exact: false,
    routeReady: true,
  },
] as const;

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <SidebarMenu>
      {NAV.filter((item) => item.routeReady).map((item) => {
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