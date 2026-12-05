"use client";

/** First-run banner for the Overview.
 *
 *  Shown when an installation exists but the account has never produced a
 *  review, so there is no activity to summarise — without it, a brand-new
 *  install lands on four zero KPIs and no idea what to do next.
 *
 *  Two deliberate choices:
 *  - Dismissal lives in localStorage and is read through useSyncExternalStore
 *    (the same hydration-safe pattern as src/hooks/use-mobile.ts). Reading
 *    localStorage inside useState would hydrate the server HTML as "visible"
 *    and the client as "hidden" — a hydration mismatch — and an effect-based
 *    read flashes the banner back on every return visit.
 *  - The repo link is built from the synced repo's own `fullName`, so it lands
 *    on the connected repository's real pull-request list. Hardcoding a repo
 *    here would send every user to one account's PRs.
 */

import { useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CommandChip } from "@/components/command-chip";

const STORAGE_KEY = "patchter.first-review-card.dismissed";
const CHANGE_EVENT = "patchter:first-review-card-change";

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  // another tab dismissing it should not resurrect the banner here
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false; // storage disabled (private mode): show the banner every visit
  }
}

// The server never knows dismissal state, so it always renders the banner;
// React swaps in the stored answer right after hydration.
function getServerSnapshot(): boolean {
  return false;
}

function dismiss(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // nothing to clean up: the banner simply comes back next visit
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function FirstReviewCard({ repoFullName }: { repoFullName: string | null }) {
  const dismissed = useSyncExternalStore(subscribe, readDismissed, getServerSnapshot);
  if (dismissed) return null;

  const prsHref = repoFullName ? `https://github.com/${repoFullName}/pulls` : null;

  return (
    <Card className="border-accent/40 bg-accent/5">
      {/* no py-4: Card already applies py-6, and doubling it put the banner's
          first line 40px below its top edge while every other card header on
          the screen insets 24px — the same rhythm break the KPI row had */}
      <CardContent className="px-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {/* text-base while every other card title is text-sm: this banner is the
                screen's one memorably accented element, so it must also lead
                typographically rather than leaning on the tint alone */}
            <h2 className="text-base font-semibold">Trigger your first review</h2>
            <p className="mt-1 text-sm text-muted">
              {repoFullName ? (
                <>
                  Open a pull request on{" "}
                  <span className="font-medium text-foreground">{repoFullName}</span> and
                  Patchter reviews it automatically — or comment a command below on any PR.
                </>
              ) : (
                <>
                  Open a pull request on a watched repository and Patchter reviews it
                  automatically — or comment a command below on any PR.
                </>
              )}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            className="shrink-0 text-muted hover:text-foreground"
            aria-label="Dismiss the first-review hint"
            onClick={dismiss}
          >
            <X className="size-4" />
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {prsHref ? (
            <Button size="sm" asChild>
              <a href={prsHref} target="_blank" rel="noreferrer">
                Open pull requests
              </a>
            </Button>
          ) : null}
          <CommandChip command="@patchter review" />
          <CommandChip command="@patchter ask" />
          <CommandChip command="@patchter diagram" />
        </div>
      </CardContent>
    </Card>
  );
}