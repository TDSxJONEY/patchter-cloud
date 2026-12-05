"use client";

/** The one interactive element on /onboarding: sync installations from GitHub
 *  and land on the dashboard.
 *
 *  Split out of the page because the page is a Server Component that owns the
 *  quota constants — a client page importing `@/lib/quota` drags Prisma and the
 *  Neon adapter into the browser bundle (Turbopack fails chunk generation),
 *  which is the same trap the repositories editor already avoids. */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { syncInstallationsAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";

export function SyncButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSync() {
    setPending(true);
    setError(null);
    try {
      await syncInstallationsAction();
      // Discovered installations means the layout's 0-install gate no longer
      // applies, so the dashboard is the right destination. If the GitHub App
      // API returned nothing the layout will bounce straight back here, which
      // is the honest outcome: the user stays where they can still act.
      router.push("/dashboard");
    } catch (syncError) {
      setError(
        `Could not reach GitHub to sync installations: ${String(syncError).slice(0, 160)}`,
      );
      setPending(false);
    }
  }

  return (
    <>
      <form action={onSync} className="block">
        <Button type="submit" variant="outline" className="w-full" disabled={pending}>
          {pending ? (
            <>
              <RefreshCw size={13} className="animate-spin" /> Syncing…
            </>
          ) : (
            "I've connected — sync now"
          )}
        </Button>
      </form>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/5 px-4 py-3 text-sm text-rose-300">
          {error}
        </p>
      ) : null}
    </>
  );
}