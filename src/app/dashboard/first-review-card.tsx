"use client";

/** First-run checklist for the Overview.
 *
 *  Shown when an installation exists but the account has never produced a
 *  review, so there is no activity to summarise — without it, a brand-new
 *  install lands on four zero stats and no idea what to do next.
 *
 *  Three steps, each with one state. "Install the app" is always done here
 *  (the page only renders this card once an installation exists), "Enable a
 *  repository" is done when at least one repo is enabled, and the third step is
 *  the pending action. The checklist deliberately never claims a review
 *  completed: `counts.reviews` also counts queued and failed rows, so a green
 *  fourth step would be a lie the data cannot back.
 *
 *  Dismissal lives in localStorage and is read through useSyncExternalStore
 *  (the same hydration-safe pattern as src/hooks/use-mobile.ts). Reading
 *  localStorage inside useState would hydrate the server HTML as "visible"
 *  and the client as "hidden" — a hydration mismatch — and an effect-based
 *  read flashes the banner back on every return visit.
 */

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

function StepMarker({ done }: { done: boolean }) {
  if (done) {
    return (
      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-success text-success">
        <Check className="size-3" aria-hidden />
      </span>
    );
  }
  return (
    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-input">
      <span aria-hidden className="size-1.5 rounded-full bg-faint" />
    </span>
  );
}

export function FirstReviewCard({
  repoFullName,
  activeRepos,
}: {
  repoFullName: string | null;
  activeRepos: number;
}) {
  const dismissed = useSyncExternalStore(subscribe, readDismissed, getServerSnapshot);
  if (dismissed) return null;

  const prsHref = repoFullName ? `https://github.com/${repoFullName}/pulls` : null;

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-sm font-semibold leading-5">Get your first review</h2>
        <Button
          variant="ghost"
          size="icon-xs"
          className="-mt-1 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label="Dismiss the first-review checklist"
          onClick={dismiss}
        >
          <X className="size-4" />
        </Button>
      </div>

      <ol className="mt-3 space-y-3">
        <li className="flex items-start gap-2.5">
          <StepMarker done />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-[13px] leading-5 text-muted-foreground">
              Install the app
              <span className="text-xs leading-4 text-faint">Done</span>
            </p>
          </div>
        </li>

        <li className="flex items-start gap-2.5">
          <StepMarker done={activeRepos > 0} />
          <div className="min-w-0 flex-1">
            {activeRepos > 0 ? (
              <p className="flex flex-wrap items-center gap-2 text-[13px] leading-5 text-muted-foreground">
                Enable a repository
                <span className="text-xs leading-4 text-faint">Done</span>
              </p>
            ) : (
              <>
                <p className="text-[13px] leading-5 text-foreground">Enable a repository</p>
                <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
                  Patchter reviews active public repositories only. Select a public repository in GitHub App settings, then sync it here.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-2">
                  <Link href="/dashboard/repositories">Choose repositories</Link>
                </Button>
              </>
            )}
          </div>
        </li>

        <li className="flex items-start gap-2.5">
          <StepMarker done={false} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-5 text-foreground">
              Open a pull request on an active public repository, or comment <span className="font-mono">@patchter review</span> in its PR thread
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <CommandChip command="@patchter review" />
              <CommandChip command="@patchter diagram" />
              <CommandChip command="@patchter ask" />
              {prsHref ? (
                <Button asChild variant="ghost" size="sm">
                  <a href={prsHref} target="_blank" rel="noreferrer">
                    Open pull requests
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </li>
      </ol>
    </Card>
  );
}
