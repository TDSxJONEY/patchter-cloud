/** Dashboard chrome: collapsible shadcn Sidebar shell (Ctrl+B) — installation
 *  switcher, 4-item primary nav, profile popover. Warm-charcoal surfaces via
 *  the --sidebar-* tokens in globals.css. The floating status bar and the
 *  hardcoded "Live demo" link are gone: every control here is data-driven. */

import Link from "next/link";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { ChevronsUpDown, LogOut, Plus, UserRound } from "lucide-react";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { installationKeyStatus } from "@/lib/byok";
import { PatchMark } from "@/components/patch-mark";
import { CommandChip } from "@/components/command-chip";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
} from "@/components/ui/sidebar";
import { SidebarNav } from "./sidebar-nav";
import { SidebarInsetHeader } from "./sidebar-inset-header";

const PR_COMMANDS = ["@patchter review", "@patchter diagram", "@patchter ask"] as const;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await io();
  const session = await auth();
  const installations = await prisma.installation.findMany({
    select: { id: true, appInstallationId: true, accountLogin: true, suspended: true },
    orderBy: { accountLogin: "asc" },
  });
  // Zero installations is the one state the workspace cannot render usefully:
  // every panel would be an empty state. Route to onboarding, which asks for
  // the single thing that fixes it, rather than showing a workspace of voids.
  if (installations.length === 0) redirect("/onboarding");
  const keyStatuses = await Promise.all(
    installations.map((installation) => installationKeyStatus(installation.id)),
  );
  // Tier = does this installation carry its own keys (BYOK) or ride Patchter's
  // hosted free tier? Drives the badge next to every account in the switcher.
  const isByok = installations.map((_, index) => {
    const keys = keyStatuses[index];
    return keys.nvidia.stored || keys.openrouter.stored;
  });

  const active = installations[0];
  const login = session?.user?.login ?? "signed in";
  const avatar = session?.user?.avatarUrl ?? session?.user?.image ?? null;
  const initials = login.slice(0, 2).toUpperCase();

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton
                    size="lg"
                    className="data-[state=open]:bg-sidebar-accent"
                    aria-label="Switch GitHub installation"
                  >
                    <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground">
                      <PatchMark size={16} />
                    </span>
                    <span className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">
                        {active ? active.accountLogin : "No installation yet"}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {active ? (isByok[0] ? "BYOK" : "Free Tier") : "Connect GitHub"}
                      </span>
                    </span>
                    <ChevronsUpDown className="ml-auto size-4" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="bottom" align="start" className="w-72">
                  <DropdownMenuLabel>GitHub installations</DropdownMenuLabel>
                  {installations.length === 0 ? (
                    <p className="px-2 py-1.5 text-xs text-muted-foreground">
                      No installations yet. Install the GitHub App, then sign in again to
                      connect.
                    </p>
                  ) : null}
                  {installations.map((installation, index) => (
                    <DropdownMenuItem key={installation.id} asChild>
                      <a
                        href={`https://github.com/settings/installations/${installation.appInstallationId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2"
                      >
                        <span className="truncate">{installation.accountLogin}</span>
                        {installation.suspended ? (
                          <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-400">
                            suspended
                          </Badge>
                        ) : isByok[index] ? (
                          <Badge>BYOK</Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Free Tier
                          </Badge>
                        )}
                      </a>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <a
                      href="https://github.com/apps/patchter-review/installations/new"
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2"
                    >
                      <Plus className="size-4" />
                      Install on another account
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarNav />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton
                    size="lg"
                    className="data-[state=open]:bg-sidebar-accent"
                    aria-label="Account menu"
                  >
                    <Avatar className="size-8 rounded-lg ring-1 ring-sidebar-border/60">
                      {avatar ? <AvatarImage src={avatar} alt={login} /> : null}
                      {/* explicit sidebar-accent colors: the registry default
                          bg-muted/text-muted-foreground both resolve to
                          #a1a1aa here — 1:1 invisible initials */}
                      <AvatarFallback className="rounded-lg bg-sidebar-accent text-xs text-sidebar-accent-foreground">
                        {initials || <UserRound className="size-4" />}
                      </AvatarFallback>
                    </Avatar>
                    <span className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">{login}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        GitHub account
                      </span>
                    </span>
                    <ChevronsUpDown className="ml-auto size-4" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-72">
                  <DropdownMenuLabel>Quickstart & PR commands</DropdownMenuLabel>
                  <div className="flex flex-col gap-1.5 px-2 py-1.5">
                    {PR_COMMANDS.map((command) => (
                      <CommandChip key={command} command={command} className="w-fit" />
                    ))}
                  </div>
                  <p className="px-2 pb-2 text-xs text-muted-foreground">
                    Paste a command in any pull-request thread on a watched repository.
                  </p>
                  <DropdownMenuSeparator />
                  {/* "Account" misnamed this destination: it opens Keys &
                      quotas, not the user's profile — the one word guaranteed to
                      send a user somewhere else. It now names where it goes. */}
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/settings" className="flex items-center gap-2">
                      <UserRound className="size-4" />
                      Keys & quotas
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <form
                      action={async () => {
                        "use server";
                        await signOut({ redirectTo: "/" });
                      }}
                    >
                      <button
                        type="submit"
                        className="flex w-full items-center gap-2 text-left"
                      >
                        <LogOut className="size-4" />
                        Sign out
                      </button>
                    </form>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      {/* min-w-0 keeps a 900px half-screen from overflowing horizontally */}
      <SidebarInset className="min-w-0">
        {/* The trigger lives in the inset header, not the sidebar itself: on
            <1024px the sidebar collapses in place / becomes a sheet, so an
            in-sidebar trigger would be unreachable while closed. The header is
            a client component so its hint tracks the sidebar's live state. */}
        <SidebarInsetHeader />
        <main className="min-w-0 flex-1 p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}