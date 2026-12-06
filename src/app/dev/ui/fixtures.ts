import type { StatStripStat } from "@/components/patchter/stat-strip";
import type { QuotaMeterProps } from "@/components/patchter/quota-meter";
import type { RunRefProps } from "@/components/patchter/run-ref";
import type { EmptyStateProps } from "@/components/patchter/empty-state";
import type { ErrorStateProps } from "@/components/patchter/error-state";

export type Fixture<T> = {
  name: string;
  props: T;
};

export type QuotaFixtureProps = Omit<QuotaMeterProps, "className">;

export const statStripFixtures: Array<{
  name: string;
  stats: StatStripStat[];
  meter?: QuotaFixtureProps;
}> = [
  {
    name: "Four cells — reviews today carries the QuotaMeter",
    stats: [
      { label: "Reviews today", value: "3", caption: "of 30" },
      { label: "Runs", value: "1,204" },
      { label: "Tokens", value: "1,845,220", caption: "all time" },
      { label: "Active repos", value: "2", caption: "of 3" },
    ],
    meter: { used: 3, limit: 30, tier: "free" },
  },
  {
    name: "Four cells — BYOK tier, quota at 100%",
    stats: [
      { label: "Reviews today", value: "100", caption: "of 100" },
      { label: "Runs", value: "3,981" },
      { label: "Tokens", value: "12,406,880", caption: "all time" },
      { label: "Active repos", value: "4", caption: "of 4" },
    ],
    meter: { used: 100, limit: 100, tier: "byok" },
  },
  {
    name: "Three cells",
    stats: [
      { label: "Reviews today", value: "12", caption: "of 100" },
      { label: "Runs", value: "318" },
      { label: "Tokens", value: "96,430", caption: "all time" },
    ],
  },
];

export const quotaFixtures: Array<Fixture<QuotaFixtureProps>> = [
  { name: "0% — free tier, nothing used", props: { used: 0, limit: 30, tier: "free" } },
  { name: "25% — your keys", props: { used: 25, limit: 100, tier: "byok" } },
  { name: "80% — warning", props: { used: 24, limit: 30, tier: "free" } },
  { name: "100% — destructive", props: { used: 30, limit: 30, tier: "free" } },
  { name: "over limit — clamped, still destructive", props: { used: 36, limit: 30, tier: "free" } },
  { name: "empty limit — 0 of 0", props: { used: 0, limit: 0, tier: "free" } },
];

export const runRefFixtures: Array<Fixture<Omit<RunRefProps, "className">>> = [
  {
    name: "plain — no link",
    props: {
      prTitle: "Add retry to the manifest fetch",
      repoFullName: "TDSxJONEY/patchter-cloud",
      prNumber: 42,
    },
  },
  {
    name: "linked",
    props: {
      prTitle: "Add retry to the manifest fetch",
      repoFullName: "TDSxJONEY/patchter-cloud",
      prNumber: 42,
      href: "/dashboard/reviews/clx0demo0001",
    },
  },
  {
    name: "long title and long repo name — truncate with title attribute",
    props: {
      prTitle:
        "Refactor the review dispatch pipeline to honour per-installation daily caps and back off when the cap is reached",
      repoFullName: "TDSxJONEY/a-very-long-repository-name-used-for-truncation-testing",
      prNumber: 1187,
    },
  },
  {
    name: "no PR title — mono ref only",
    props: { prTitle: "", repoFullName: "TDSxJONEY/pr-playground", prNumber: 7 },
  },
];

export const emptyStateFixtures: Array<Fixture<Omit<EmptyStateProps, "action">>> = [
  {
    name: "one sentence, one action",
    props: {
      title:
        "No runs yet. Open a pull request on a watched repository, or comment @patchter review in a thread.",
    },
  },
  { name: "one sentence, no action", props: { title: "Nothing blocked right now." } },
];

export const errorStateFixtures: Array<Fixture<Omit<ErrorStateProps, "action">>> = [
  {
    name: "cause, raw message, retry",
    props: {
      cause: "This run could not be loaded.",
      message: "getReviewDetail: connection terminated (CONNECT_TIMEOUT) after 30000ms",
    },
  },
  {
    name: "no raw message — Details hidden",
    props: { cause: "The overview could not be loaded." },
  },
  {
    name: "long raw message — wraps and scrolls",
    props: {
      cause: "The overview could not be loaded.",
      message:
        "PrismaClientKnownRequestError: Invalid `prisma.usageEvent.aggregate()` invocation: Error occurred during query execution: ConnectorError(Timeout): the operation timed out after 30000ms. Body: connection terminated unexpectedly. Trace: query.usageEvent.aggregate -> render.dashboard.page -> fetch.dashboard.page",
    },
  },
];

export const statusFixtures = [
  "success",
  "partial",
  "queued",
  "running",
  "failed",
  "completed",
  "dispatched",
  "unheard-of-status",
];

export const severityFixtures = [
  "critical",
  "high",
  "medium",
  "low",
  "info",
  "unheard-of-severity",
];

export const commandFixtures = ["@patchter review", "@patchter diagram", "@patchter ask"];