"use client";

/** Slide-over drawer for per-repo review rules (server-action form). */

import { useState } from "react";
import { X } from "lucide-react";
import { updateRepoRules } from "@/lib/actions";
import { Button } from "@/components/ui";

export type RepoRuleValues = {
  id: string;
  fullName: string;
  enabled: boolean;
  dailyCap: number;
  strictness: string;
  ignorePaths: string[];
  customInstructions: string | null;
};

export function RepoRulesDrawer({ repo }: { repo: RepoRuleValues }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setSaved(false);
        }}
        className="rounded px-2 py-1 text-xs text-accent hover:bg-surface-raised"
      >
        Rules
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="relative w-full max-w-md overflow-y-auto border-l border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold">Review rules</h2>
                <p className="mt-0.5 font-mono text-xs text-muted">{repo.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-muted hover:text-foreground"
              >
                <X size={16} />
              </button>
            </div>

            <form
              action={async (formData) => {
                await updateRepoRules(formData);
                setSaved(true);
              }}
              className="mt-6 space-y-5"
            >
              <input type="hidden" name="repoId" value={repo.id} />

              <label className="block text-sm">
                <span className="text-muted">Strictness</span>
                <select
                  name="strictness"
                  defaultValue={repo.strictness}
                  className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="relaxed">relaxed — bugs & security only</option>
                  <option value="balanced">balanced — + maintainability</option>
                  <option value="strict">strict — + style & docs</option>
                </select>
              </label>

              <label className="block text-sm">
                <span className="text-muted">Ignore paths (comma-separated globs)</span>
                <input
                  name="ignorePaths"
                  defaultValue={repo.ignorePaths.join(", ")}
                  placeholder="docs/**, *.md, fixtures/**"
                  className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs"
                />
              </label>

              <label className="block text-sm">
                <span className="text-muted">Custom instructions (planner prompt)</span>
                <textarea
                  name="customInstructions"
                  defaultValue={repo.customInstructions ?? ""}
                  rows={4}
                  placeholder="e.g. flag any new print() statements; tests required for all new public functions"
                  className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </label>

              <label className="block text-sm">
                <span className="text-muted">Daily review cap</span>
                <input
                  name="dailyCap"
                  type="number"
                  min={1}
                  max={500}
                  defaultValue={repo.dailyCap}
                  className="mt-1.5 w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </label>

              <div className="flex items-center gap-3 pt-2">
                <Button type="submit">Save rules</Button>
                {saved ? <span className="text-xs text-emerald-400">saved ✓</span> : null}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}