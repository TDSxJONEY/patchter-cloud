/** BYOK & Quotas: provider cards (live vs roadmap), masked previews, rotate. */
import { Check, KeyRound, Trash2 } from "lucide-react";
import { installationKeyStatus } from "@/lib/byok";
import { listInstallationsWithRepos } from "@/lib/queries";
import { removeLlmKeyForm, saveLlmKeyForm } from "@/lib/actions";
import { Badge, Card, CardHeader } from "@/components/ui";

/** Live = the engine's PROVIDER_TABLE actually routes it today. */
const PROVIDERS = [
  { id: "nvidia", label: "NVIDIA NIM", live: true, models: "nvidia/nemotron-3-ultra-550b-a55b" },
  { id: "openrouter", label: "OpenRouter", live: true, models: "openrouter routed free tier" },
] as const;

const ROADMAP_PROVIDERS = [
  { id: "openai", label: "OpenAI", note: "engine adapter roadmap" },
  { id: "anthropic", label: "Anthropic", note: "engine adapter roadmap" },
  { id: "gemini", label: "Google Gemini", note: "engine adapter roadmap" },
] as const;

export default async function SettingsPage() {
  const installations = await listInstallationsWithRepos();
  const statuses = await Promise.all(
    installations.map((installation) => installationKeyStatus(installation.id)),
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">BYOK & quotas</h1>
        <p className="mt-1 text-sm text-muted">
          Bring-your-own LLM keys, encrypted at rest with AES-256-GCM. Keys are
          decrypted only inside a signed, single-use manifest and masked in every
          runner log line — they never touch repo secrets.
        </p>
      </div>

      {installations.map((installation, index) => (
        <Card key={installation.id}>
          <CardHeader
            title={installation.accountLogin}
            subtitle={`Installation ${installation.appInstallationId}`}
          />

          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {PROVIDERS.map((provider) => {
              const stored = statuses[index][provider.id];
              return (
                <div
                  key={provider.id}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <KeyRound size={15} className="text-accent" />
                      <h3 className="font-semibold">{provider.label}</h3>
                    </div>
                    {stored ? (
                      <Badge tone="green">
                        <Check size={11} className="mr-1" />
                        configured
                      </Badge>
                    ) : (
                      <Badge tone="slate">not set</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">{provider.models}</p>
                  {stored ? (
                    <p className="mt-3 font-mono text-xs text-muted">
                      •••••••••••••••••••• <span className="text-foreground/60">(encrypted)</span>
                    </p>
                  ) : null}

                  <div className="mt-4 flex items-center gap-2">
                    <form action={saveLlmKeyForm} className="flex flex-1 items-center gap-2">
                      <input type="hidden" name="installationId" value={installation.id} />
                      <input type="hidden" name="provider" value={provider.id} />
                      <input
                        type="password"
                        name="apiKey"
                        placeholder={stored ? "rotate key…" : "paste key…"}
                        autoComplete="off"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-background hover:bg-accent-strong"
                      >
                        {stored ? "Rotate" : "Save"}
                      </button>
                    </form>
                    {stored ? (
                      <form action={removeLlmKeyForm}>
                        <input type="hidden" name="installationId" value={installation.id} />
                        <input type="hidden" name="provider" value={provider.id} />
                        <button
                          type="submit"
                          className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                          title="Remove key"
                        >
                          <Trash2 size={14} />
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* roadmap providers — honest: the engine cannot route these yet */}
          <div className="border-t border-border p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Roadmap providers
            </h3>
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
              The engine provider table routes NVIDIA and OpenRouter today; adding a
              provider is one entry in <code className="font-mono">PROVIDER_TABLE</code>.
            </p>
          </div>
        </Card>
      ))}

      {/* quota per repo */}
      <Card>
        <CardHeader title="Daily caps" subtitle="per-repo attempt caps (edit in Overview rules)" />
        <div className="divide-y divide-border">
          {installations.flatMap((installation) =>
            installation.repos.map((repo) => (
              <div key={repo.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-mono text-xs">{repo.fullName}</span>
                <span className="text-muted">{repo.dailyCap} reviews/day</span>
              </div>
            )),
          )}
        </div>
      </Card>
    </div>
  );
}