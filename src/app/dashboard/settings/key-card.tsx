"use client";

/** BYOK key card: Save & Verify with live GET /models, inline feedback. */

import { useState } from "react";
import { ArrowUpRight, Check, KeyRound, RotateCw, Trash2 } from "lucide-react";
import { saveAndVerifyLlmKeyForm, removeLlmKeyForm } from "@/lib/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
  const [pending, setPending] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <KeyRound size={15} className="text-accent" />
          <h3 className="font-semibold">{label}</h3>
        </div>
        {stored ? (
          <Badge variant="default">
            <Check size={11} className="mr-1" />
            configured
          </Badge>
        ) : (
          <Badge variant="outline">not set</Badge>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">{models}</p>
      {stored && keyHint ? (
        <p className="mt-2 font-mono text-xs text-muted">{keyHint} (encrypted)</p>
      ) : null}

      <div className="mt-4 flex items-center gap-2">
        <a
          href={SIGNUP_LINKS[provider]}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted ring-1 ring-inset ring-border hover:bg-surface-raised hover:text-foreground"
        >
          Get API Key <ArrowUpRight size={11} />
        </a>
      </div>

      <form
        className="mt-2 flex items-center gap-2"
        action={async (formData) => {
          setPending(true);
          setResult(null);
          const outcome = await saveAndVerifyLlmKeyForm(formData);
          setResult(outcome);
          setPending(false);
        }}
      >
        <input type="hidden" name="installationId" value={installationId} />
        <input type="hidden" name="provider" value={provider} />
        <input
          type="password"
          name="apiKey"
          autoComplete="off"
          placeholder={stored ? "rotate key…" : "paste key…"}
          className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs"
        />
        <Button type="submit" className="h-8" >
          {pending ? (
            <>
              <RotateCw size={12} className="animate-spin" /> Verifying…
            </>
          ) : stored ? (
            "Rotate"
          ) : (
            "Save & Verify"
          )}
        </Button>
      </form>

      {result ? (
        <p
          className={`mt-2 text-xs ${result.ok ? "text-emerald-400" : "text-rose-400"}`}
          role="status"
        >
          {result.ok ? "✓ " : "✗ "}
          {result.message}
        </p>
      ) : null}

      {stored ? (
        // Two-step instead of one-shot submit: removing a BYOK key is
        // destructive AND silently drops the installation back onto hosted
        // keys, so the confirm line states the consequence before it happens.
        confirmRemove ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-2">
            <p className="min-w-0 flex-1 text-xs text-muted">
              Remove this key? Patchter falls back to hosted keys, so reviews keep
              running at the free-tier limit. You can add a new key at any time.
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
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            className="mt-2 inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
          >
            <Trash2 size={12} /> Remove key
          </button>
        )
      ) : null}
    </div>
  );
}