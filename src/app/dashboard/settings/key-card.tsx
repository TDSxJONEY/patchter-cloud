"use client";

/** BYOK key row inside an installation group: collapsed row with state and an
 *  Add key / Rotate action that expands to the save-and-verify form, the
 *  provider's key link, and the { ok, message } outcome. Both server forms and
 *  their field names are unchanged; only the presentation is. */

import { useState } from "react";
import { ArrowUpRight, KeyRound, RotateCw, Trash2 } from "lucide-react";
import { saveAndVerifyLlmKeyForm, removeLlmKeyForm } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Pure constants inlined: importing byok here would drag Prisma + the Neon
 *  adapter into the CLIENT bundle. */
const SIGNUP_LINKS = {
  nvidia: "https://build.nvidia.com",
  openrouter: "https://openrouter.ai/keys",
} as const;

export type KeyCardProps = {
  installationId: string;
  provider: "nvidia" | "openrouter";
  label: string;
  models: string;
  stored: boolean;
  keyHint: string | null;
};

export function KeyCard({
  installationId,
  provider,
  label,
  models,
  stored,
  keyHint,
}: KeyCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <li>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <KeyRound aria-hidden className="size-4 shrink-0 text-faint" />
            <h3 className="text-[13px] font-medium leading-5">{label}</h3>
          </div>
          <p className="mt-0.5 truncate font-mono text-xs leading-4 text-muted-foreground" title={models}>
            {models}
          </p>
          {stored ? (
            <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
              Your key{" "}
              <span className="font-mono">{keyHint ? `••••${keyHint}` : "configured"}</span>
            </p>
          ) : (
            <p className="mt-0.5 text-xs leading-4 text-muted-foreground">Not set</p>
          )}
        </div>
        <Button
          type="button"
          variant={stored ? "outline" : "default"}
          size="sm"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded((open) => !open);
            setResult(null);
            setConfirmRemove(false);
          }}
        >
          {stored ? "Rotate" : "Add key"}
        </Button>
      </div>

      {expanded ? (
        <div className="space-y-2 border-t border-border bg-muted/40 px-4 py-3">
          <form
            className="flex flex-wrap items-center gap-2"
            action={async (formData) => {
              setPending(true);
              setResult(null);
              const outcome = await saveAndVerifyLlmKeyForm(formData);
              setResult(outcome);
              setPending(false);
              if (outcome.ok) setApiKey("");
            }}
          >
            <input type="hidden" name="installationId" value={installationId} />
            <input type="hidden" name="provider" value={provider} />
            <Input
              type="password"
              name="apiKey"
              autoComplete="off"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={stored ? "Paste a new key" : "Paste your API key"}
              aria-label={`${label} API key`}
              className="min-w-0 flex-1 sm:max-w-xs"
            />
            <Button type="submit" size="sm" disabled={pending || apiKey.trim() === ""}>
              {pending ? (
                <>
                  <RotateCw aria-hidden className="size-3.5 animate-spin" /> Verifying…
                </>
              ) : (
                "Save and verify"
              )}
            </Button>
          </form>
          <a
            href={SIGNUP_LINKS[provider]}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs leading-4 text-muted-foreground transition-colors duration-120 hover:text-foreground hover:underline"
          >
            Get API key <ArrowUpRight aria-hidden className="size-3.5" />
          </a>
          {result ? (
            <p
              role="status"
              className={cn("text-xs leading-4", result.ok ? "text-success" : "text-destructive")}
            >
              {result.message}
            </p>
          ) : null}
        </div>
      ) : null}

      {stored ? (
        confirmRemove ? (
          // Two-step instead of one-shot submit: removing a BYOK key is
          // destructive AND silently drops the installation back onto hosted
          // keys, so the confirm line states the consequence before it happens.
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
            <p className="min-w-0 flex-1 text-xs leading-4 text-muted-foreground">
              Remove this key? Patchter falls back to hosted keys, so reviews keep
              running at the free-tier limit.
            </p>
            <form action={removeLlmKeyForm} className="flex items-center gap-2">
              <input type="hidden" name="installationId" value={installationId} />
              <input type="hidden" name="provider" value={provider} />
              <Button type="submit" variant="destructive" size="xs">
                Remove
              </Button>
            </form>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setConfirmRemove(false)}
            >
              Keep
            </Button>
          </div>
        ) : (
          <div className="border-t border-border px-4 py-2">
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              className="inline-flex items-center gap-1 text-xs leading-4 text-destructive transition-colors duration-120 hover:text-foreground"
            >
              <Trash2 aria-hidden className="size-3.5" /> Remove key
            </button>
          </div>
        )
      ) : null}
    </li>
  );
}