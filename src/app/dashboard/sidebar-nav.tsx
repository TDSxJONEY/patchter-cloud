"use client";

/** Primary nav with active-route highlighting (client component: needs
 *  usePathname; the layout itself stays a server component for auth + data).
 *  The four items are the routes that exist today; each sets data-active so
 *  the brand bar in the registry button lights on the left. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderGit2, History, LayoutDashboard, Settings } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/reviews", label: "Runs", icon: History, exact: false },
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