/** One vocabulary for run types, shared by every screen.
 *
 * The same @patchter run must read identically on the overview, the history
 * table, and the inspector badge - three screens previously had three
 * spellings ("ask" raw vs "@patchter Q&A"). Change it here, it changes
 * everywhere. */

// "diagram" matches the REVIEW_FILTERS pill label exactly: the pill row reads
// "@patchter Diagrams", so a diagram run's badge would otherwise contradict the
// pill the user clicked to find it.
const TRIGGER_LABEL: Record<string, string> = {
  review: "PR review",
  ask: "@patchter Q&A",
  diagram: "@patchter Diagrams",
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

export type ReviewFilterParams = {
  trigger?: string;
  mode?: string;
};

/** Run-type filter pills, as (label, params) pairs — one vocabulary shared by
 *  the pill row and the query string it builds. The label users read and the
 *  params the query understands are declared together here so a new filter
 *  cannot be added without both sides agreeing.
 *
 *  Annotated as a uniform type rather than a bare `as const`: the "All" entry
 *  has an empty params object, and without the annotation `filter.params.trigger`
 *  is a type error on that member. */
export const REVIEW_FILTERS: ReadonlyArray<{
  label: string;
  params: ReviewFilterParams;
}> = [
  { label: "All", params: {} },
  { label: "PR Reviews", params: { trigger: "pr" } },
  { label: "@patchter Q&A", params: { trigger: "comment", mode: "ask" } },
  { label: "@patchter Diagrams", params: { trigger: "comment", mode: "diagram" } },
];

/** Does this run match the given filter params? Pure, so the pill row and the
 *  list query share one predicate instead of each re-deriving the rules. */
export function matchesReviewFilter(
  review: { trigger: string; mode: string },
  params: ReviewFilterParams,
): boolean {
  if (params.trigger && review.trigger !== params.trigger) return false;
  if (params.mode && review.mode !== params.mode) return false;
  return true;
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