"use client";

/** Sync Repos with inline feedback (added/revoked counts, never silent).
 *  Kept for /dashboard/repositories (M3) — the Overview no longer imports it. */

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { syncReposAction } from "@/lib/actions";
import type { SyncResult } from "@/lib/github-sync";

export function SyncReposButton({ installationId }: { installationId: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      {result ? (
        <span className="text-xs text-muted">
          synced {result.total} repos · {result.added.length} added · {result.revoked.length}{" "}
          revoked
        </span>
      ) : null}
      {error ? <span className="text-xs text-rose-400">{error}</span> : null}
      <Button
        variant="outline"
        size="sm"
        className="h-7 text-xs"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          try {
            setResult(await syncReposAction(installationId));
          } catch (syncError) {
            setError(String(syncError).slice(0, 80));
          } finally {
            setPending(false);
          }
        }}
      >
        <RefreshCw size={12} className={pending ? "animate-spin" : ""} /> Sync Repos
      </Button>
    </div>
  );
}