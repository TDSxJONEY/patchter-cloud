"use client";

/** Repository selector: client-side search over repo.fullName plus the list.
 *
 *  The filter is `useState` only — no network round-trip per keystroke, because
 *  the full list is already in the page's props. Selection is deliberately NOT
 *  local state: it pushes `?repo=<id>`, so a deep link, a refresh, and the back
 *  button all resolve to the same repository. */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export type RepoListEntry = {
  id: string;
  fullName: string;
  enabled: boolean;
  dailyCap: number;
  /** account login of the owning installation — shown when several are linked */
  accountLogin: string;
};

export function RepoListPane({
  repos,
  selectedId,
}: {
  repos: RepoListEntry[];
  selectedId: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return repos;
    return repos.filter((repo) => repo.fullName.toLowerCase().includes(needle));
  }, [repos, query]);

  return (
    <Card className="lg:h-fit">
      <CardContent className="px-4 py-4">
        <div className="relative">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter repositories"
            aria-label="Filter repositories by name"
            className="h-8 pl-7 text-xs"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="px-1 py-4 text-center text-xs text-muted">
            No repository matches “{query.trim()}”.
          </p>
        ) : (
          <ul className="mt-3 space-y-0.5">
            {filtered.map((repo) => {
              const active = repo.id === selectedId;
              return (
                <li key={repo.id}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => router.push(`/dashboard/repositories?repo=${repo.id}`)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors",
                      active
                        ? "bg-surface-raised font-medium text-foreground"
                        : "text-muted hover:bg-surface-raised hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{repo.fullName}</span>
                    {/* dot + label, matching the StatusBadge convention the rest
                        of the product uses: colour is never the only signal, and
                        "Paused" spelled out reads as reversible, not broken */}
                    <span className="flex shrink-0 items-center gap-1.5 text-[11px]">
                      <span
                        aria-hidden
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          repo.enabled ? "bg-emerald-500" : "bg-zinc-500",
                        )}
                      />
                      <span className={repo.enabled ? "text-muted" : "text-muted"}>
                        {repo.enabled ? "Active" : "Paused"}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}