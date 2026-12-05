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
 *  how a UI ends up lying about which repos are watched. */

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { RotateCw, Save } from "lucide-react";
import { toggleRepoEnabled, updateRepoRules } from "@/lib/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { CommandChip } from "@/components/command-chip";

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

export function RepoRulesEditor({
  repo,
  tier,
  limits,
}: {
  repo: RepoRuleValues;
  tier: "free" | "byok";
  limits: RepoCapLimits;
}) {
  const [pending, setPending] = useState(false);
  const [togglePending, setTogglePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Same pattern as KeyCard and SyncReposButton: a server action invoked from a
  // client component, with local pending/error state. A save that THROWS must
  // say so — a silent failure is the one state where the user believes the rules
  // changed and they did not.
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-4 px-5 space-y-0">
        <div className="min-w-0">
          <CardTitle className="truncate text-sm">{repo.fullName}</CardTitle>
          <p className="mt-0.5 text-xs text-muted">
            {repo.enabled ? "Reviews run on new pull requests." : "Reviews are paused."}
          </p>
        </div>
        {/* The repo itself on GitHub, not only its PR thread: the row-level "open
                repo" action existed on the old /dashboard table and nowhere
                else after the move, leaving only the installation-level
                "Manage on GitHub" (which is the App settings, not the repo). */}
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <a
            href={`https://github.com/${repo.fullName}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-accent hover:underline"
          >
            Open repository
          </a>
          <a
            href={`https://github.com/${repo.fullName}/pulls`}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-accent hover:underline"
          >
            Open pull requests
          </a>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-5">
        {/* Active / Paused — reversible by design: the caption says what happens
            next, and the switch is the same control on both branches */}
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-background px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{repo.enabled ? "Active" : "Paused"}</p>
            <p className="mt-0.5 text-xs text-muted">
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
          className="space-y-5"
          action={async (formData) => {
            setPending(true);
            setError(null);
            try {
              await updateRepoRules(formData);
              setSaved(true);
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
          <label className="block text-sm">
            <span className="text-muted">Strictness</span>
            <select
              name="strictness"
              defaultValue={repo.strictness}
              className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              {STRICTNESS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="text-muted">Ignore paths — files Patchter never reviews</span>
            <Input
              name="ignorePaths"
              defaultValue={repo.ignorePaths.join(", ")}
              placeholder="docs/**, *.md, fixtures/**"
              className="mt-1.5 font-mono text-xs"
            />
          </label>

          <label className="block text-sm">
            <span className="text-muted">Custom instructions — extra rules for every review</span>
            <textarea
              name="customInstructions"
              defaultValue={repo.customInstructions ?? ""}
              rows={3}
              placeholder="e.g. flag any new print() statements; tests required for all new public functions"
              className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </label>

          <div>
            <label className="block text-sm" htmlFor={`cap-${repo.id}`}>
              <span className="text-muted">Daily review cap</span>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                {/* Free tier: the field is inert (dispatch enforces a flat 10
                    per installation on hosted keys), so an editable input that
                    saves with "Rules saved" lets the user set 100, be told it
                    worked, and never learn that 10 is still in force. Show the
                    number that will actually apply instead of accepting a lie. */}
                <Input
                  id={`cap-${repo.id}`}
                  name="dailyCap"
                  type="number"
                  min={limits.min}
                  max={limits.max}
                  defaultValue={tier === "free" ? limits.freeTierCap : repo.dailyCap}
                  disabled={tier === "free"}
                  className="w-24 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <span className="text-xs text-muted">
                  {tier === "byok"
                    ? `${limits.min}–${limits.max} reviews a day on your own keys.`
                    : `The free tier allows ${limits.freeTierCap} a day per installation on Patchter's hosted keys — this setting starts applying once you add your own key.`}
                </span>
              </div>
            </label>
            {tier === "free" ? (
              <p className="mt-2 text-xs text-muted">
                Effective cap today: {limits.freeTierCap} a day.{" "}
                <Link href="/dashboard/settings" className="text-accent hover:underline">
                  Add your own key to raise it
                </Link>
              </p>
            ) : null}
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Could not save</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {/* Sticky below lg: the stacked editor is taller than a half-screen, and the
              primary action fell ~25px past the fold — the exact failure the
              split pane was built to fix. At lg and above it is a normal block
              inside the page flow. */}
          <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-2 flex flex-wrap items-center gap-3 rounded-b-xl border-t border-border bg-card/95 px-5 py-3 backdrop-blur supports-[backdrop-filter]:bg-card/80 lg:static lg:mx-0 lg:mb-0 lg:mt-0 lg:rounded-none lg:border-t-0 lg:bg-transparent lg:px-0 lg:py-0">
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <RotateCw size={13} className="animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Save size={13} /> Save rules
                </>
              )}
            </Button>
            {saved ? (
              <span role="status" className="text-xs text-emerald-400">
                Rules saved
              </span>
            ) : null}
          </div>
        </form>

        <div className="border-t border-border pt-4">
          <p className="text-xs text-muted">Try a command on any pull request</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <CommandChip command="@patchter diagram" />
            <CommandChip command="@patchter review" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}