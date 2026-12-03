/** Dashboard chrome: dark sidebar shell (3 pillars) + status + profile menu. */
import Link from "next/link";
import { io } from "next/cache";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PatchMark } from "@/components/patch-mark";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/reviews", label: "Run History" },
  { href: "/dashboard/settings", label: "BYOK & Quotas" },
];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await io();
  const session = await auth();
  const installations = await prisma.installation.findMany({
    select: { appInstallationId: true, accountLogin: true, suspended: true },
  });
  const suspended = installations.filter((i) => i.suspended).length;

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="sticky top-0 h-screen w-60 shrink-0 border-r border-border bg-surface">
        <div className="px-5 py-5">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold tracking-tight">
            <PatchMark size={16} /> Patchter
          </Link>
        </div>
        <nav className="space-y-0.5 px-2">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-0 w-full border-t border-border px-3 pb-14 pt-3">
          <div className="flex items-center justify-between px-2 py-1 text-xs text-muted">
            <span className="truncate">
              {session?.user?.login ?? session?.user?.email ?? "signed in"}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button type="submit" className="hover:text-foreground">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border px-6 py-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span
              className={cn(
                "inline-flex h-2 w-2 rounded-full",
                suspended > 0 ? "bg-amber-400" : "bg-emerald-500",
              )}
            />
            {installations.length} installation{installations.length === 1 ? "" : "s"}
            {suspended > 0 ? ` · ${suspended} suspended` : ""}
            {installations[0] ? ` · ${installations[0].accountLogin}` : ""}
          </div>
          <a
            href="https://github.com/TDSxJONEY/pr-playground/pull/1"
            className="text-xs text-muted hover:text-foreground"
          >
            Live demo ↗
          </a>
        </header>
        <main className="min-w-0 flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}