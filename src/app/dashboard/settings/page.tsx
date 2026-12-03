/** Settings: BYOK LLM keys per installation (encrypted at rest). */
import { installationKeyStatus } from "@/lib/byok";
import { listInstallationsWithRepos } from "@/lib/queries";
import { removeLlmKeyForm, saveLlmKeyForm } from "@/lib/actions";
import { Badge, Card, CardHeader, Table, Td, Th } from "@/components/ui";

const PROVIDERS = ["nvidia", "openrouter"] as const;

export default async function SettingsPage() {
  const installations = await listInstallationsWithRepos();
  const statuses = await Promise.all(
    installations.map((installation) => installationKeyStatus(installation.id)),
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Bring your own LLM keys — stored encrypted (AES-256-GCM) and supplied to
          the runner inside a signed, single-use manifest. Never written to logs
          or repo secrets.
        </p>
      </div>

      {installations.map((installation, index) => (
        <Card key={installation.id}>
          <CardHeader
            title={installation.accountLogin}
            subtitle={`Installation ${installation.appInstallationId} · reviews run with these keys`}
          />
          <Table>
            <thead>
              <tr>
                <Th>Provider</Th>
                <Th>Key</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {PROVIDERS.map((provider) => {
                const stored = statuses[index][provider];
                return (
                  <tr key={provider}>
                    <Td className="font-mono text-xs text-slate-600">{provider}</Td>
                    <Td>
                      {stored ? (
                        <Badge tone="green">configured</Badge>
                      ) : (
                        <Badge tone="slate">not set</Badge>
                      )}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <form
                          action={saveLlmKeyForm}
                          className="flex items-center gap-2"
                        >
                          <input type="hidden" name="installationId" value={installation.id} />
                          <input type="hidden" name="provider" value={provider} />
                          <input
                            type="password"
                            name="apiKey"
                            placeholder={stored ? "replace key…" : "paste key…"}
                            className="h-8 w-64 rounded-lg border border-slate-200 px-2.5 text-xs"
                            autoComplete="off"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                          >
                            Save
                          </button>
                        </form>
                        {stored ? (
                          <form action={removeLlmKeyForm}>
                            <input type="hidden" name="installationId" value={installation.id} />
                            <input type="hidden" name="provider" value={provider} />
                            <button
                              type="submit"
                              className="rounded px-2 py-1 text-xs text-rose-500 hover:bg-rose-50"
                            >
                              Remove
                            </button>
                          </form>
                        ) : null}
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ))}
    </div>
  );
}