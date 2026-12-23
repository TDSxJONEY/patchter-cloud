"use client";

/** Inline rule editor for the selected repository.
 *
 *  Replaces the slide-over Sheet: on a half-screen a Sheet clips its own Save
 *  button, so the rules could be edited but not committed. Everything here is
 *  in the page's main flow, always visible.
 *
 *  The switch is server-driven (`checked={repo.enabled}` with the toggle
 *  revalidating the page) rather than local state, so it cannot drift from the
 *  database — an optimistic local flip that a failed write never corrects is
 *  how a UI ends up lying about which repos are watched. The rules form sits in
 *  one 640px column with no card around it: rows separated by rules, and a
 *  footer that appears only once something is dirty, so an always-visible Save
 *  never lies about there being changes when there are none. */

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink, RotateCw, Save } from "lucide-react";
import { toggleRepoEnabled, updateRepoRules } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { CommandChip } from "@/components/command-chip";
import { ErrorState } from "@/components/patchter/error-state";
import { QuotaMeter } from "@/components/patchter/quota-meter";

export type RepoRuleValues = {
  id: string;
  fullName: string;
  enabled: boolean;
  dailyCap: number;
  strictness: string;
  ignorePaths: string[];
  customInstructions: string | null;
};

const STRICTNESS_OPTIONS = [
  { value: "relaxed", label: "Relaxed — bugs & security only" },
  { value: "balanced", label: "Balanced — + maintainability" },
  { value: "strict", label: "Strict — + style & docs" },
] as const;

/** The cap bounds are passed in rather than imported from `@/lib/quota`:
 *  that module reaches `./db` → Prisma + the Neon adapter, and importing it
 *  from a client component drags the whole server data layer into the browser
 *  bundle. The server page owns the numbers and hands them down. */
export type RepoCapLimits = {
  min: number;
  max: number;
  freeTierCap: number;
};

/** The selected repo's own installation, from getQuotaStatus: the number the
 *  enforcer applies today, which the repo row's cap column cannot express. */
export type RepoQuota = {
  tier: "free" | "byok";
  effectiveCap: number;
  used: number;
};

export function RepoRulesEditor({
  repo,
  tier,
  limits,
  quota,
}: {
  repo: RepoRuleValues;
  tier: "free" | "byok";
  limits: RepoCapLimits;
  quota: RepoQuota;
}) {
  const [pending, setPending] = useState(false);
  const [togglePending, setTogglePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // Same pattern as KeyCard and SyncReposButton: a server action invoked from a
  // client component, with local pending/error state. A save that THROWS must
  // say so — a silent failure is the one state where the user believes the rules
  // changed and they did not.
  return (
    <div className="max-w-[640px]">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-border pb-4">
        <div className="min-w-0">
          <h2
            className="truncate font-mono text-[13px] leading-5 text-foreground"
            title={repo.fullName}
          >
            {repo.fullName}
          </h2>
          <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
            {repo.enabled ? "Reviews run on new pull requests." : "Reviews are paused."}
          </p>
        </div>
        {/* The repo itself on GitHub, not only its PR thread: the row-level "open
            repo" action existed on the old /dashboard table and nowhere
            else after the move, leaving only the installation-level
            "Manage on GitHub" (which is the App settings, not the repo). */}
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <Button variant="ghost" size="sm" asChild>
            <a
              href={`https://github.com/${repo.fullName}`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink aria-hidden className="size-3.5" />
              Open repository
            </a>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <a
              href={`https://github.com/${repo.fullName}/pulls`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink aria-hidden className="size-3.5" />
              Open pull requests
            </a>
          </Button>
        </div>
      </div>

      {/* Active / Paused — reversible by design: the caption says what happens
          next, and the switch is the same control on both branches */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium leading-5">
            {repo.enabled ? "Active" : "Paused"}
          </p>
          <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
            {repo.enabled
              ? "Patchter reviews every new pull request in this repository."
              : "No automatic reviews. An explicit @patchter review still runs."}
          </p>
        </div>
        {/* The toggle is a server round trip with no local state, so without
            pending/error feedback a click produced zero visible response
            until revalidation. toast covers both outcomes; `checked` stays
            server-driven so the UI can never lie about the stored state. */}
        <Switch
          checked={repo.enabled}
          disabled={togglePending}
          onCheckedChange={async (next) => {
            setTogglePending(true);
            try {
              await toggleRepoEnabled(repo.id, next);
              toast.success(
                next ? "Reviews resumed for this repository" : "Reviews paused — resume any time",
              );
            } catch (toggleError) {
              toast.error(`Could not change review state: ${String(toggleError).slice(0, 120)}`);
            } finally {
              setTogglePending(false);
            }
          }}
          aria-label={repo.enabled ? "Pause reviews" : "Resume reviews"}
        />
      </div>

      <form
        className="border-t border-border"
        onChange={() => setDirty(true)}
        action={async (formData) => {
          setPending(true);
          setError(null);
          try {
            await updateRepoRules(formData);
            setDirty(false);
            toast.success("Rules saved");
          } catch (saveError) {
            setError(String(saveError).slice(0, 200));
          } finally {
            setPending(false);
          }
        }}
      >
        <input type="hidden" name="repoId" value={repo.id} />
        {/* A disabled input is not submitted, so updateRepoRules would fall
            back to its 50 default and overwrite a repo that had some other
            value — the stored number diverging from what the UI showed. Send
            the repo's real cap through so a free-tier save is a no-op on it. */}
        {tier === "free" ? (
          <input type="hidden" name="dailyCap" value={repo.dailyCap} />
        ) : null}

        {/* outcome-language labels: "planner prompt" and "comma-separated
            globs" name the system; the user wants to know what changes */}
        <div className="space-y-1 py-4">
          <label className="block" htmlFor={`strictness-${repo.id}`}>
            <span className="text-[13px] leading-5 text-foreground">Strictness</span>
            <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">
              What Patchter flags in a pull request.
            </span>
          </label>
          <select
            id={`strictness-${repo.id}`}
            name="strictness"
            defaultValue={repo.strictness}
            className="mt-2 h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-[13px] leading-5"
          >
            {STRICTNESS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1 border-t border-border py-4">
          <label className="block">
            <span className="text-[13px] leading-5 text-foreground">
              Ignore paths — files Patchter never reviews
            </span>
          </label>
          <Input
            name="ignorePaths"
            defaultValue={repo.ignorePaths.join(", ")}
            placeholder="docs/**, *.md, fixtures/**"
            className="font-mono text-xs"
          />
        </div>

        <div className="space-y-1 border-t border-border py-4">
          <label className="block">
            <span className="text-[13px] leading-5 text-foreground">
              Custom instructions — extra rules for every review
            </span>
          </label>
          <textarea
            name="customInstructions"
            defaultValue={repo.customInstructions ?? ""}
            rows={3}
            placeholder="e.g. flag any new print() statements; tests required for all new public functions"
            className="mt-2 w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-[13px] leading-5"
          />
        </div>

        <div className="space-y-1 border-t border-border py-4">
          <label className="block" htmlFor={`cap-${repo.id}`}>
            <span className="text-[13px] leading-5 text-foreground">Daily review cap</span>
            <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">
              Reviews Patchter starts in this repository in one day.
            </span>
          </label>
          {/* Free tier: the field is inert (dispatch enforces a flat cap per
              installation on hosted keys), so an editable input that saves with
              "Rules saved" lets the user set 100, be told it worked, and never
              learn that 10 is still in force. Show the number that will actually
              apply instead of accepting a lie. */}
          {tier === "free" ? (
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[13px] font-semibold leading-5 tabular-nums">
                {quota.effectiveCap} reviews per installation per day
              </p>
              <p className="text-xs leading-4 text-muted-foreground">
                Hosted tier limit. Your saved {repo.dailyCap}/day repository cap applies only with your own key.
              </p>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Input
                id={`cap-${repo.id}`}
                name="dailyCap"
                type="number"
                min={limits.min}
                max={limits.max}
                defaultValue={repo.dailyCap}
                className="w-24 tabular-nums"
              />
              <span className="text-xs leading-4 text-muted-foreground">
                {limits.min}–{limits.max} reviews a day on your own keys.
              </span>
            </div>
          )}

          {/* The enforcer's number, not the repo row's: getQuotaStatus derives
              the cap the same way dispatchOrBlock does, so a free-tier
              installation whose repo says 50 shows 10 and says why. */}
          <div className="mt-3 space-y-2">
            <p className="text-xs leading-4 text-muted-foreground">
              Effective today:{" "}
              <span className="tabular-nums text-foreground">{quota.effectiveCap}</span> a day,{" "}
              <span className="tabular-nums text-foreground">{quota.used}</span> used today
            </p>
            <QuotaMeter
              used={quota.used}
              limit={quota.effectiveCap}
              tier={quota.tier}
              className="max-w-[280px]"
            />
            {quota.tier === "free" ? (
              <p className="text-xs leading-4 text-muted-foreground">
                Reviews count at dispatch, so a failing review still spends quota.{" "}
                <Link
                  href="/dashboard/settings"
                  className="text-foreground underline-offset-4 hover:underline"
                >
                  Add your own key to raise it
                </Link>
              </p>
            ) : null}
          </div>
        </div>

        {error ? (
          <ErrorState
            className="my-4"
            cause="Rules could not be saved."
            message={error}
            action={
              <Button type="submit" size="sm" variant="outline" disabled={pending}>
                Try saving again
              </Button>
            }
          />
        ) : null}

        {/* Shown only when dirty: an always-visible Save asserts there are
            changes when there are none, and the primary action fell past the
            fold on a half-screen. */}
        {dirty || error ? (
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <RotateCw aria-hidden className="size-3.5 animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Save aria-hidden className="size-3.5" /> Save rules
                </>
              )}
            </Button>
            <span role="status" className="text-xs leading-4 text-muted-foreground">
              {pending ? "Saving…" : error ? "Not saved" : "Unsaved changes"}
            </span>
          </div>
        ) : null}
      </form>

      <div className="mt-6 max-w-[640px] space-y-2 border-t border-border pt-4">
        <p className="text-xs font-medium leading-4 text-faint">PR commands</p>
        <div className="flex flex-wrap gap-2">
          <CommandChip command="@patchter diagram" />
          <CommandChip command="@patchter review" />
        </div>
        <p className="text-xs leading-4 text-muted-foreground">
          Click a command to copy it, then paste it as a comment on any pull request in this
          repository.
        </p>
      </div>
    </div>
  );
}
