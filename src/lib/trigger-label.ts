/** One vocabulary for run types, shared by every screen.
 *
 * The same @patchter run must read identically on the overview, the history
 * table, and the inspector badge - three screens previously had three
 * spellings ("ask" raw vs "@patchter Q&A"). Change it here, it changes
 * everywhere. */

const TRIGGER_LABEL: Record<string, string> = {
  review: "PR review",
  ask: "@patchter Q&A",
  diagram: "@patchter diagram",
};

/** Label for a run's trigger + mode (e.g. ("comment", "ask") -> "@patchter Q&A"). */
export function runTypeLabel(trigger: string, mode: string): string {
  if (trigger === "comment") {
    return TRIGGER_LABEL[mode] ?? "@patchter " + mode;
  }
  return TRIGGER_LABEL.review;
}

/** Label for a job record - Job carries the webhook `event`
 * (pull_request | issue_comment | workflow_dispatch), not a `trigger`, so map
 * the event onto the same vocabulary instead of inventing a second one. */
export function jobLabel(event: string, mode: string): string {
  return runTypeLabel(event === "issue_comment" ? "comment" : "pr", mode);
}

/** Provider display name for the raw provider:model slug. */
export function providerLabel(slug: string | null): string {
  if (!slug) return "pending";
  const prefix = slug.split(":", 1)[0].toLowerCase();
  const nameMap: Record<string, string> = {
    nvidia: "NVIDIA NIM",
    openrouter: "OpenRouter",
    mock: "Mock (offline)",
  };
  // fall back to the bare prefix rather than the whole slug: an unmapped
  // provider must not re-leak the model path into a user-facing panel
  return nameMap[prefix] ?? prefix;
}