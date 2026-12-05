/** Settings: a two-column workspace with a sub-nav rail.
 *
 *  Rebuilt from a single long scroll into `lg:grid-cols-[200px_1fr]`: the left
 *  rail is a sticky anchor nav on desktop and a horizontally scrolling strip on
 *  narrow screens (a vertical rail would push the content off a half-screen),
 *  and each section answers one question.
 *
 *  The old "Daily caps" card read repo.dailyCap straight off the row, so a
 *  free-tier installation whose repo said 50 displayed "50 reviews/day" while
 *  the enforcer allowed 10. It is replaced by getQuotaStatus, which derives
 *  the number from the same tier logic dispatchOrBlock uses. */

import { installationKeyStatus, resolveLlmKeys } from "@/lib/byok";
import { listInstallationsWithRepos, getQuotaStatus } from "@/lib/queries";
import { BYOK_DAILY_CAP_CEILING, FREE_TIER_DAILY_CAP } from "@/lib/quota";
import { auth, signOut } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { KeyCard } from "./key-card";
import { cn } from "@/lib/utils";

/** Live = the engine's PROVIDER_TABLE actually routes it today. */
const PROVIDERS = [
  {
    id: "nvidia" as const,
    label: "NVIDIA NIM",
    models: "nvidia/nemotron-3-ultra-550b-a55b · verified at build.nvidia.com",
  },
  {
    id: "openrouter" as const,
    label: "OpenRouter",
    models: "openrouter routed free tier · verified at openrouter.ai/keys",
  },
] as const;

const ROADMAP_PROVIDERS = [
  { id: "openai", label: "OpenAI", note: "engine adapter roadmap" },
  { id: "anthropic", label: "Anthropic", note: "engine adapter roadmap" },
  { id: "gemini", label: "Google Gemini", note: "engine adapter roadmap" },
];

const SECTIONS = [
  { id: "llm-providers", label: "LLM Providers (BYOK)" },
  { id: "usage-quotas", label: "Usage & Quotas" },
  { id: "account", label: "Account" },
] as const;

const INSTALL_URL = "https://github.com/apps/patchter-review/installations/new";

export default async function SettingsPage() {
  const installations = await listInstallationsWithRepos();
  const statuses = await Promise.all(
    installations.map((installation) => installationKeyStatus(installation.id)),
  );
  const quotaStatuses = await Promise.all(
    installations.map((installation) => getQuotaStatus(installation.id)),
  );
  // "none" means neither a stored key nor the platform's hosted env keys are
  // available — the one state where a user cannot run anything at all.
  const hostedKeys = await Promise.all(
    installations.map((installation) => resolveLlmKeys(installation.id)),
  );
  const noHostedKeys = installations.length > 0 && hostedKeys.every((k) => k.source === "none");
  const session = await auth();
  const login = session?.user?.login ?? "signed in";
  const avatar = session?.user?.avatarUrl ?? session?.user?.image ?? null;
  const initials = login.slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Keys, quotas, and your account — everything in one place.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr]">
        {/* sub-nav: sticky vertical on desktop, horizontal scroll below lg */}
        <nav aria-label="Settings sections" className="lg:sticky lg:top-0 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto pb-1 text-sm lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
            {SECTIONS.map((section) => (
              <li key={section.id} className="shrink-0">
                <a
                  href={`#${section.id}`}
                  className={cn(
                    "block whitespace-nowrap rounded-lg px-3 py-1.5 text-muted transition-colors hover:bg-surface-raised hover:text-foreground",
                  )}
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-8">
          {/* ------------------------------------------------ LLM Providers */}
          <section id="llm-providers" className="scroll-mt-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold">LLM providers (BYOK)</h2>
              <p className="mt-1 text-sm text-muted">
                Hosted keys power {FREE_TIER_DAILY_CAP} reviews/day out of the box. Add
                your own key for {FREE_TIER_DAILY_CAP}–{BYOK_DAILY_CAP_CEILING} — and to use your own
                provider quota instead of ours.
              </p>
            </div>

            {noHostedKeys ? (
              <Card className="border-amber-500/30 bg-amber-500/5">
                <CardContent className="px-5 py-4 text-sm">
                  <p className="font-medium text-amber-400">
                    No hosted keys are configured for this deployment.
                  </p>
                  <p className="mt-1 text-muted">
                    Reviews cannot run until Patchter&apos;s hosted keys are set, or you add
                    your own key below.
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {installations.length === 0 ? (
              <Card>
                <CardContent className="px-5 py-6 text-sm">
                  <p>No GitHub installation yet.</p>
                  <p className="mt-1 text-muted">
                    Install Patchter on your GitHub account, then sign in again to sync your
                    repositories.
                  </p>
                  <a
                    href={INSTALL_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
                  >
                    Install GitHub App
                  </a>
                </CardContent>
              </Card>
            ) : null}

            {installations.map((installation, index) => (
              <Card key={installation.id}>
                <CardHeader>
                  <CardTitle className="text-sm">{installation.accountLogin}</CardTitle>
                  {/* account login is the user-facing identity; the raw numeric
                      installation id is an internal handle, not a label */}
                  <p className="mt-0.5 text-xs text-muted">
                    GitHub App installation ·{" "}
                    {statuses[index].nvidia.stored || statuses[index].openrouter.stored
                      ? "your own key configured"
                      : "using hosted keys"}
                  </p>
                </CardHeader>

                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  {PROVIDERS.map((provider) => {
                    const status = statuses[index][provider.id];
                    return (
                      <KeyCard
                        key={provider.id}
                        installationId={installation.id}
                        provider={provider.id}
                        label={provider.label}
                        models={provider.models}
                        stored={status.stored}
                        keyHint={status.keyHint}
                      />
                    );
                  })}
                </div>

                <div className="border-t border-border p-5">
                  <h3 className="text-sm font-semibold">Roadmap providers</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {ROADMAP_PROVIDERS.map((provider) => (
                      <div
                        key={provider.id}
                        className="rounded-lg border border-dashed border-border p-3 text-center"
                      >
                        <p className="text-sm font-medium text-muted">{provider.label}</p>
                        <p className="mt-0.5 text-xs text-muted/70">{provider.note}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-muted">
                    NVIDIA and OpenRouter are wired today; OpenAI, Anthropic, and Gemini
                    arrive with the next provider adapters.
                  </p>
                </div>
              </Card>
            ))}
          </section>

          {/* -------------------------------------------------- Usage & Quotas */}
          <section id="usage-quotas" className="scroll-mt-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold">Usage & quotas</h2>
              <p className="mt-1 text-sm text-muted">
                Your daily review allowance, and where it comes from.
              </p>
            </div>

            {installations.map((installation, index) => {
              const quota = quotaStatuses[index];
              if (!quota) return null;
              const pct =
                quota.effectiveCap > 0
                  ? Math.min(100, Math.round((quota.used / quota.effectiveCap) * 100))
                  : 0;
              const warn = pct > 80;
              return (
                <Card key={installation.id}>
                  <CardHeader>
                    <CardTitle className="text-sm">{installation.accountLogin}</CardTitle>
                    <p className="mt-0.5 text-xs text-muted">
                      {quota.tier === "byok"
                        ? `BYOK · up to ${quota.effectiveCap} reviews/day on your own keys`
                        : `Free Hosted Tier · ${FREE_TIER_DAILY_CAP} reviews/day on Patchter's hosted keys`}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4 px-5">
                    <div>
                      <p className="text-2xl font-bold tabular-nums">
                        {quota.used}{" "}
                        <span className="text-base font-medium text-muted">
                          of {quota.effectiveCap} reviews today
                        </span>
                      </p>
                      <Progress
                        value={pct}
                        className={cn(
                          "mt-2",
                          warn
                            ? "bg-rose-500/45 [&_[data-slot=progress-indicator]]:bg-rose-500"
                            : "bg-accent/45",
                        )}
                      />
                      <p className="mt-2 text-xs text-muted">
                        {quota.remaining} left today · resets at {quota.resetsAt}. Reviews
                        count at dispatch, so a failing review still spends quota — the LLM
                        call already happened.
                      </p>
                    </div>

                    {quota.tier === "free" ? (
                      <p className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm text-muted">
                        On the Free Hosted Tier the daily cap is a flat{" "}
                        {FREE_TIER_DAILY_CAP} per installation on Patchter&apos;s hosted
                        keys, so per-repo caps are not applied. Add your own key to use up
                        to {BYOK_DAILY_CAP_CEILING} a day.
                      </p>
                    ) : null}

                    {quota.repos.length > 0 ? (
                      <div>
                        <h3 className="text-sm font-semibold">Per-repo caps</h3>
                        <ul className="mt-2 divide-y divide-border">
                          {quota.repos.map((repo) => (
                            <li
                              key={repo.id}
                              className="flex items-center justify-between gap-3 py-2 text-sm"
                            >
                              <span className="min-w-0 truncate font-mono text-xs">
                                {repo.fullName}
                              </span>
                              <span className="shrink-0 text-xs text-muted">
                                {repo.enabled ? "active" : "paused"} · {repo.dailyCap}/day
                                {quota.tier === "free" ? " (not applied on free tier)" : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-xs text-muted">
                          Caps are edited per repository in Repositories.
                        </p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </section>

          {/* -------------------------------------------------------- Account */}
          <section id="account" className="scroll-mt-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold">Account</h2>
              <p className="mt-1 text-sm text-muted">Who is signed in.</p>
            </div>
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
                <div className="flex items-center gap-3">
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatar}
                      alt=""
                      width={36}
                      height={36}
                      className="rounded-lg ring-1 ring-border"
                    />
                  ) : (
                    <span className="flex size-9 items-center justify-center rounded-lg bg-surface-raised text-sm font-semibold">
                      {initials}
                    </span>
                  )}
                  <div>
                    <p className="text-sm font-medium">{login}</p>
                    <p className="text-xs text-muted">GitHub account</p>
                  </div>
                </div>
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button
                    type="submit"
                    className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-medium text-muted hover:bg-surface-raised hover:text-foreground"
                  >
                    Sign out
                  </button>
                </form>
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}