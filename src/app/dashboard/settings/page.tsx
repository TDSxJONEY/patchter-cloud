/** BYOK & Quotas: provider cards with Save & Verify, roadmap honesty, caps. */
import { installationKeyStatus } from "@/lib/byok";
import { listInstallationsWithRepos } from "@/lib/queries";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { KeyCard } from "./key-card";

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
          Bring-your-own LLM keys, verified live before saving and encrypted at rest
          with AES-256-GCM. Keys are decrypted only inside a signed, single-use
          manifest and masked in every runner log line — they never touch repo secrets.
        </p>
      </div>

      {installations.map((installation, index) => (
        <Card key={installation.id}>
          <CardHeader>
            <CardTitle className="text-sm">{installation.accountLogin}</CardTitle>
            <p className="mt-0.5 text-xs text-muted">
              Installation {installation.appInstallationId}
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
              NVIDIA and OpenRouter are wired today; OpenAI, Anthropic, and Gemini arrive
              with the next provider adapters.
            </p>
          </div>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Daily caps</CardTitle>
          {/* Honest pointer: the rules editor lives on /dashboard/repositories, which
              does not ship in this milestone — naming an affordance that isn't
              there sends users hunting for a control that cannot be found. */}
            <p className="mt-0.5 text-xs text-muted">
              Per-repo caps, shown read-only. Editing arrives with Repositories in the next
              update.
            </p>
        </CardHeader>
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