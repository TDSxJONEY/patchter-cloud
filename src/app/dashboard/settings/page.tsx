/** Settings: one 760px column with a sticky section sub-nav.
 *
 *  Providers are rows inside one bordered group per installation, not cards
 *  inside a card, and every number comes from the same query the enforcer
 *  uses (getQuotaStatus derives the cap from the tier, not from the repo row),
 *  so a free-tier installation whose repo says 50 shows 10 and says why.
 *  The page title lives in the shell header, so nothing is repeated here. */

import Link from "next/link";
import { installationKeyStatus, resolveLlmKeys } from "@/lib/byok";
import { listInstallationsWithRepos, getQuotaStatus } from "@/lib/queries";
import { BYOK_DAILY_CAP_CEILING, FREE_TIER_DAILY_CAP } from "@/lib/quota";
import { auth, signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { QuotaMeter } from "@/components/patchter/quota-meter";
import { ResetTime } from "@/components/patchter/reset-time";
import { EmptyState } from "@/components/patchter/empty-state";
import { KeyCard } from "./key-card";
import { SectionNav } from "./section-nav";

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

const SECTIONS = [
  { id: "llm-providers", label: "LLM providers" },
  { id: "usage-quotas", label: "Usage & quotas" },
] as const;

/** Where reviews get their keys from, per installation. "none" means neither
 *  a stored key nor the platform's hosted env keys exist — the one state
 *  where a user cannot run anything at all. */
const SOURCE_COPY: Record<"byok" | "beta-env" | "none", string> = {
  byok: "Reviews use your keys",
  "beta-env": "Reviews use hosted keys",
  none: "No key available",
};

const INSTALL_URL = "https://github.com/apps/patchter-review/installations/new";

export default async function SettingsPage() {
  const installations = await listInstallationsWithRepos();
  const statuses = await Promise.all(
    installations.map((installation) => installationKeyStatus(installation.id)),
  );
  const quotaStatuses = await Promise.all(
    installations.map((installation) => getQuotaStatus(installation.id)),
  );
  const hostedKeys = await Promise.all(
    installations.map((installation) => resolveLlmKeys(installation.id)),
  );
  const session = await auth();
  const login = session?.user?.login ?? "signed in";

  return (
    <div className="grid max-w-[760px] gap-6 lg:grid-cols-[128px_minmax(0,1fr)] lg:gap-8">
      <SectionNav sections={SECTIONS} />

      <div className="min-w-0 space-y-8">
        {installations.length === 0 ? (
          <EmptyState
            title="No GitHub installation yet."
            action={
              <Button asChild>
                <a href={INSTALL_URL} target="_blank" rel="noreferrer">
                  Install GitHub App
                </a>
              </Button>
            }
          />
        ) : (
          <>
            {/* ------------------------------------------------ LLM Providers */}
            <section id="llm-providers" className="scroll-mt-16 space-y-4">
              <div>
                <h2 className="text-sm font-semibold leading-5">LLM providers</h2>
                <p className="mt-1 text-xs leading-4 text-muted-foreground">
                  Add your own key to bill your provider quota instead of ours, up to{" "}
                  {BYOK_DAILY_CAP_CEILING} reviews/day. Keys are verified when saved — a key
                  is only ever called stored after the provider accepts it.
                </p>
              </div>

              {installations.map((installation, index) => {
                const status = statuses[index];
                const source = hostedKeys[index].source;
                const byok = status.nvidia.stored || status.openrouter.stored;
                return (
                  <Card key={installation.id}>
                    <CardContent className="p-0">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
                        <h3 className="text-[13px] font-medium leading-5">
                          {installation.accountLogin}
                        </h3>
                        <span className="text-xs leading-4 tabular-nums text-muted-foreground">
                          {byok ? "BYOK" : "Free tier"}
                        </span>
                      </div>
                      <p className="border-b border-border px-4 py-2 text-xs leading-4 text-muted-foreground">
                        {SOURCE_COPY[source]}
                        {source === "none"
                          ? " — reviews cannot run until hosted keys are set or you add your own key."
                          : ""}
                      </p>
                      <ul className="divide-y divide-border">
                        {PROVIDERS.map((provider) => (
                          <KeyCard
                            key={provider.id}
                            installationId={installation.id}
                            provider={provider.id}
                            label={provider.label}
                            models={provider.models}
                            stored={status[provider.id].stored}
                            keyHint={status[provider.id].keyHint}
                          />
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                );
              })}

              <p className="text-xs leading-4 text-muted-foreground">
                NVIDIA NIM and OpenRouter are wired today; other providers arrive with the
                next engine adapters.
              </p>
            </section>

            {/* -------------------------------------------------- Usage & Quotas */}
            <section id="usage-quotas" className="scroll-mt-16 space-y-4">
              <div>
                <h2 className="text-sm font-semibold leading-5">Usage & quotas</h2>
                <p className="mt-1 text-xs leading-4 text-muted-foreground">
                  Your daily review allowance, and where it comes from.
                </p>
              </div>

              {installations.map((installation, index) => {
                const quota = quotaStatuses[index];
                if (!quota) return null;
                return (
                  <Card key={installation.id}>
                    <CardContent className="p-0">
                      <div className="border-b border-border px-4 py-3">
                        <h3 className="text-[13px] font-medium leading-5">
                          {installation.accountLogin}
                        </h3>
                        <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
                          {quota.tier === "byok"
                            ? `BYOK · up to ${quota.effectiveCap} reviews/day on your own keys`
                            : `Free Hosted Tier · ${FREE_TIER_DAILY_CAP} reviews/day on hosted keys`}
                        </p>
                      </div>

                      <div className="space-y-2 px-4 py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <p className="text-sm leading-5">
                            <span className="font-semibold tabular-nums">{quota.used}</span>{" "}
                            <span className="text-muted-foreground">
                              of {quota.effectiveCap} used today
                            </span>
                          </p>
                          <p className="text-xs leading-4 tabular-nums text-muted-foreground">
                            {quota.remaining} left today
                          </p>
                        </div>
                        <QuotaMeter
                          used={quota.used}
                          limit={quota.effectiveCap}
                          tier={quota.tier}
                        />
                        <p className="text-xs leading-4 text-muted-foreground">
                          Resets <ResetTime />. Reviews count at dispatch, so a failing
                          review still spends quota — the LLM call already happened.
                        </p>
                      </div>

                      {quota.repos.length > 0 ? (
                        <div className="border-t border-border">
                          <h4 className="px-4 py-2 text-xs font-medium leading-4 text-faint">
                            Per-repo caps
                          </h4>
                          <ul className="divide-y divide-border border-t border-border">
                            {quota.repos.map((repo) => (
                              <li key={repo.id}>
                                <Link
                                  href={`/dashboard/repositories?repo=${repo.id}`}
                                  className="flex items-center justify-between gap-3 px-4 py-2 transition-colors duration-120 hover:bg-muted/50"
                                >
                                  <span
                                    className="min-w-0 truncate font-mono text-xs leading-4"
                                    title={repo.fullName}
                                  >
                                    {repo.fullName}
                                  </span>
                                  <span className="shrink-0 text-xs leading-4 tabular-nums text-muted-foreground">
                                    {repo.enabled ? "active" : "paused"}
                                    {quota.tier === "byok" ? ` · ${repo.dailyCap}/day` : null}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {quota.tier === "free" ? (
                        <p className="border-t border-border px-4 py-2 text-xs leading-4 text-muted-foreground">
                          On the Free Hosted Tier the cap is a flat {FREE_TIER_DAILY_CAP} per
                          installation on Patchter&apos;s hosted keys, so per-repo caps are not
                          applied. Add your own key to use up to {BYOK_DAILY_CAP_CEILING} a day.
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                );
              })}
            </section>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs leading-4 text-muted-foreground">
            Signed in as <span className="font-mono">{login}</span>
          </p>
          {/* Sign out also lives in the sidebar user menu; this row keeps the
              account form on the page where users expect it. */}
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
