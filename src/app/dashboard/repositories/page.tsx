/** Master-detail Repositories: a split pane, never a slide-over Sheet.
 *
 *  The old rules editor lived in a Sheet on /dashboard, which is exactly what
 *  clipped the Save button on a half-screen. This route keeps the list on the
 *  left and the editor on the right so both are always visible and reachable:
 *  at >=1024px they sit side by side, below that they stack with the list above
 *  the detail (the detail is NOT sticky — a sticky pane on a short screen
 *  hides the list behind it and re-creates the original problem).
 *
 *  Selection is a `?repo=<id>` searchParam read by THIS server component, so a
 *  deep link, a refresh, and a back-button all land on the same repo.
 */

import { prisma } from "@/lib/db";
import { listInstallationsWithRepos } from "@/lib/queries";
import {
  BYOK_DAILY_CAP_CEILING,
  FREE_TIER_DAILY_CAP,
  MIN_DAILY_CAP,
} from "@/lib/quota";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowUpRight, Plus } from "lucide-react";
import { SyncReposButton } from "../sync-repos-button";
import { RepoListPane } from "./repo-list-pane";
import { RepoRulesEditor } from "./repo-rules-editor";

const INSTALL_URL = "https://github.com/apps/patchter-review/installations/new";

export default async function RepositoriesPage({
  searchParams,
}: {
  // Next 16: searchParams is a Promise — awaiting it is required
  searchParams: Promise<{ repo?: string }>;
}) {
  const { repo: selectedId } = await searchParams;
  const installations = await listInstallationsWithRepos();

  if (installations.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <Card>
          <CardContent className="px-5 py-10 text-center">
            <p className="text-sm">
              No GitHub installation yet, so there is nothing to configure.
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              Install Patchter on your GitHub account, then sign in again — your
              repositories appear here and start reviewing automatically.
            </p>
            <div className="mt-4 flex justify-center">
              <Button asChild>
                <a href={INSTALL_URL} target="_blank" rel="noreferrer">
                  <Plus size={14} /> Install GitHub App
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Flatten one level: the list pane only needs the owning account's login
  // (to disambiguate repos of the same name across installations), not the
  // whole nested installation record.
  const repos = installations.flatMap((installation) =>
    installation.repos.map((repo) => ({
      ...repo,
      accountLogin: installation.accountLogin,
    })),
  );
  const selected = repos.find((repo) => repo.id === selectedId) ?? repos[0] ?? null;

  // Tier is a property of the INSTALLATION, not the repo: one LlmKey row lifts
  // the whole account off the flat free cap.
  const installationIds = installations.map((installation) => installation.id);
  const keysStored = await prisma.llmKey.count({ where: { installationId: { in: installationIds } } });
  const tier = keysStored > 0 ? "byok" : "free";

  if (repos.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <Card>
          <CardContent className="px-5 py-10 text-center">
            <p className="text-sm">No repositories selected.</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              Add repositories in your GitHub App settings, then run Sync Repos —
              they appear here with their review rules.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <SyncReposButton installationId={installations[0].id} />
              <Button variant="outline" asChild>
                <a
                  href={`https://github.com/settings/installations/${installations[0].appInstallationId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Manage on GitHub <ArrowUpRight size={12} />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // the selected repo's own installation drives the Sync / Manage targets
  const selectedInstallation =
    installations.find((installation) =>
      installation.repos.some((repo) => repo.id === selected?.id),
    ) ?? installations[0];

  return (
    <div className="space-y-6">
      <PageHeader
        syncButton={<SyncReposButton installationId={selectedInstallation.id} />}
        manageHref={`https://github.com/settings/installations/${selectedInstallation.appInstallationId}`}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        <RepoListPane repos={repos} selectedId={selected.id} />
        {selected ? (
          <RepoRulesEditor
            repo={{
              id: selected.id,
              fullName: selected.fullName,
              enabled: selected.enabled,
              dailyCap: selected.dailyCap,
              strictness: selected.strictness,
              ignorePaths: selected.ignorePaths,
              customInstructions: selected.customInstructions,
            }}
            tier={tier}
            limits={{
              min: MIN_DAILY_CAP,
              max: BYOK_DAILY_CAP_CEILING,
              freeTierCap: FREE_TIER_DAILY_CAP,
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

function PageHeader({
  syncButton,
  manageHref,
}: {
  syncButton?: React.ReactNode;
  manageHref?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">Repositories</h1>
        <p className="mt-1 text-sm text-muted">
          Pick a repository to edit how Patchter reviews it.
        </p>
      </div>
      {syncButton || manageHref ? (
        <div className="flex flex-wrap items-center gap-2">
          {syncButton}
          {manageHref ? (
            <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
              <a href={manageHref} target="_blank" rel="noreferrer">
                Manage on GitHub <ArrowUpRight size={12} />
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}