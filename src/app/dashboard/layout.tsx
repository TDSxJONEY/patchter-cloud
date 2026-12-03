/** Dashboard chrome: top nav + session sign-out (server action, no client JS).
 *  `dynamic` exports are banned under cacheComponents, so the segment opts out
 *  of the static shell with await io() before the session read — without it
 *  every dashboard route logs a dev-tools issue (Auth.js uses
 *  crypto.getRandomValues during prerender, which Next 16 blocks). */
import { io } from "next/cache";
import Link from "next/link";
import { auth, signOut } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await io();
  const session = await auth();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <nav className="flex items-center gap-5 text-sm">
            <Link href="/dashboard" className="font-semibold text-slate-900">
              🩹 Patchter Cloud
            </Link>
            <Link href="/dashboard" className="text-slate-500 hover:text-slate-900">
              Overview
            </Link>
            <Link href="/dashboard/reviews" className="text-slate-500 hover:text-slate-900">
              Reviews
            </Link>
          </nav>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>{session?.user?.login ?? session?.user?.email ?? "signed in"}</span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button type="submit" className="rounded px-2 py-1 hover:bg-slate-100">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}