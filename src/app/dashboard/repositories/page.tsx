/** Master-detail Repositories: a split pane, never a table.
 *
 *  The old rules editor lived in a Sheet on /dashboard, which is exactly what
 *  clipped the Save button on a half-screen. This route keeps the list on the
 *  left and the editor on the right so both are always visible and reachable:
 *  at >=768px they sit side by side, below that they stack with the list above
 *  the detail (the detail is NOT sticky — a sticky pane on a short screen
 *  hides the list behind it and re-creates the original problem).
 *
 *  Selection is a `?repo=<id>` searchParam read by THIS server component, so a
 *  deep link, a refresh, and a back-button all land on the same repo. The
 *  route title lives in the shell header, so nothing is repeated here, and the
 *  "effective today" line below the cap comes from getQuotaStatus for the
 *  selected repo's own installation — the one number the enforcer actually
 *  applies, instead of the raw cap column on the repo row.
 */

import { prisma } from "@/lib/db";
import { getQuotaStatus, listInstallationsWithRepos } from "@/lib/queries";
import {
  BYOK_DAILY_CAP_CEILING,
  FREE_TIER_DAILY_CAP,
  MIN_DAILY_CAP,
} from "@/lib/quota";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/patchter/empty-state";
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
      <div className="max-w-[640px] rounded-lg border border-border">
        <EmptyState
          title="No GitHub installation yet, so there is no repository to configure. Install Patchter on your account, then sign in again — your repositories appear here and start reviewing automatically."
          action={
            <Button asChild>
              <a href={INSTALL_URL} target="_blank" rel="noreferrer">
                Install GitHub App
              </a>
            </Button>
          }
        />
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
    // The selected repo's own installation drives the Sync / Manage targets
    const emptyInstallation = installations[0];
    return (
      <div className="max-w-[640px] rounded-lg border border-border">
        <EmptyState
          title="No repositories selected. Add repositories in your GitHub App settings, then run Sync repos — they appear here with their review rules."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <SyncReposButton installationId={emptyInstallation.id} />
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`https://github.com/settings/installations/${emptyInstallation.appInstallationId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink aria-hidden className="size-3.5" />
                  Manage on GitHub
                </a>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  // the selected repo's own installation drives the Sync / Manage targets
  const selectedInstallation =
    installations.find((installation) =>
      installation.repos.some((repo) => repo.id === selected?.id),
    ) ?? installations[0];
  // Same query the enforcer uses, for the selected repo's installation: the
  // account-wide tier above cannot prove which installation owns this repo, and
  // a cap read off the repo row shows 50 on an installation that is still on
  // the flat hosted tier.
  const quota = await getQuotaStatus(selectedInstallation.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-2">
        <SyncReposButton installationId={selectedInstallation.id} />
        <Button variant="outline" size="sm" asChild>
          <a
            href={`https://github.com/settings/installations/${selectedInstallation.appInstallationId}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden className="size-3.5" />
            Manage on GitHub
          </a>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[280px_minmax(0,1fr)] md:gap-8">
        <RepoListPane repos={repos} selectedId={selected.id} />
        {selected ? (
          // key resets the form's uncontrolled fields on selection change —
          // without it the new repo's Strictness/cap boxes keep the previous
          // repo's typed values until a full reload.
          <RepoRulesEditor
            key={selected.id}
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
            quota={{
              tier: quota.tier,
              effectiveCap: quota.effectiveCap,
              used: quota.used,
            }}
          />
        ) : null}
      </div>
    </div>
  );
}