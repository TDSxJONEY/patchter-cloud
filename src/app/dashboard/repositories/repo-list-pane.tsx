"use client";

/** Repository selector: client-side search over repo.fullName plus the list.
 *
 *  The filter is `useState` only — no network round-trip per keystroke, because
 *  the full list is already in the page's props. Selection is deliberately NOT
 *  local state: it pushes `?repo=<id>`, so a deep link, a refresh, and the back
 *  button all resolve to the same repository.
 *
 *  The pane is a flush column, not a card: a card inside the page's split
 *  grid adds a second surface level around rows that are the page's list, and
 *  the only divider it needs is the rule between it and the detail. */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/patchter/empty-state";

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
    <div className="border-b border-border pb-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6">
      <div className="relative">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter repositories"
          aria-label="Filter repositories by name"
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          className="px-0 py-4"
          title={`No repository matches “${query.trim()}”.`}
          action={
            <Button variant="outline" size="sm" onClick={() => setQuery("")}>
              Clear filter
            </Button>
          }
        />
      ) : (
        <ul className="mt-3">
          {filtered.map((repo) => {
            const active = repo.id === selectedId;
            return (
              <li key={repo.id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => router.push(`/dashboard/repositories?repo=${repo.id}`)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors duration-120",
                    active
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  <span className="min-w-0 flex-1 truncate" title={repo.fullName}>
                    {repo.fullName}
                  </span>
                  {/* dot + label, matching the StatusBadge convention the rest
                      of the product uses: colour is never the only signal, and
                      "Paused" spelled out reads as reversible, not broken */}
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span
                      aria-hidden
                      className={cn(
                        "size-1.5 rounded-full",
                        repo.enabled ? "bg-success" : "bg-faint",
                      )}
                    />
                    <span className="text-xs leading-4 text-muted-foreground">
                      {repo.enabled ? "Active" : "Paused"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
