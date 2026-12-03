"use client";

/** Per-repo rules in a shadcn slide-over Sheet, with copyable @patchter chips. */

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { updateRepoRules } from "@/lib/actions";

export type RepoRuleValues = {
  id: string;
  fullName: string;
  enabled: boolean;
  dailyCap: number;
  strictness: string;
  ignorePaths: string[];
  customInstructions: string | null;
};

export function RepoRulesSheet({ repo }: { repo: RepoRuleValues }) {
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 text-xs">
          Rules
        </Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto border-border bg-surface sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Review rules</SheetTitle>
          <SheetDescription className="font-mono text-xs">{repo.fullName}</SheetDescription>
        </SheetHeader>

        <form
          className="mt-6 space-y-5"
          action={async (formData) => {
            await updateRepoRules(formData);
            setSaved(true);
          }}
        >
          <input type="hidden" name="repoId" value={repo.id} />

          <label className="block text-sm">
            <span className="text-muted">Strictness</span>
            <select
              name="strictness"
              defaultValue={repo.strictness}
              className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="relaxed">relaxed — bugs & security only</option>
              <option value="balanced">balanced — + maintainability</option>
              <option value="strict">strict — + style & docs</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="text-muted">Ignore paths (comma-separated globs)</span>
            <Input
              name="ignorePaths"
              defaultValue={repo.ignorePaths.join(", ")}
              placeholder="docs/**, *.md, fixtures/**"
              className="mt-1.5 font-mono text-xs"
            />
          </label>

          <label className="block text-sm">
            <span className="text-muted">Custom instructions (planner prompt)</span>
            <textarea
              name="customInstructions"
              defaultValue={repo.customInstructions ?? ""}
              rows={4}
              placeholder="e.g. flag any new print() statements; tests required for all new public functions"
              className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-sm">
            <span className="text-muted">Daily review cap</span>
            <Input
              name="dailyCap"
              type="number"
              min={1}
              max={500}
              defaultValue={repo.dailyCap}
              className="mt-1.5 w-24"
            />
          </label>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit">Save rules</Button>
            {saved ? (
              <span className="flex items-center gap-1 text-xs text-emerald-400">
                <Check size={12} /> saved
              </span>
            ) : null}
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function CommandChip({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title={`Copy "${command}" to comment on a PR`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(command);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // clipboard blocked (http origin): select-style fallback is overkill here
        }
      }}
      className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-xs text-muted transition-colors hover:border-accent/50 hover:text-accent"
    >
      {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
      {command}
    </button>
  );
}