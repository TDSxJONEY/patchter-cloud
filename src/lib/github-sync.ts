/**
 * Installation repository sync: GitHub's view of repo access becomes our rows.
 *
 * Mirrors what `installation_repositories` webhooks do in the background, but
 * on demand for the dashboard button. Upserts newly granted repos (default
 * enabled) and DEACTIVATES revoked ones — never deletes, so review history
 * and job rows survive.
 */

import { prisma } from "./db";
import { githubApi, mintInstallationToken } from "./github/app";
import { isPublicRepository } from "./public-repository";

export type SyncResult = {
  added: string[];
  revoked: string[];
  total: number;
};

export async function syncInstallationRepos(
  installationRowId: string,
): Promise<SyncResult> {
  const installation = await prisma.installation.findUnique({
    where: { id: installationRowId },
    select: { appInstallationId: true },
  });
  if (!installation) throw new Error("installation not found");

  const { token } = await mintInstallationToken(installation.appInstallationId);
  const githubRepos = new Set<string>();
  for (let page = 1; ; page += 1) {
    const data = await githubApi<{
      repositories: Array<{ full_name: string; private?: boolean; visibility?: string }>;
    }>(token, `/installation/repositories?per_page=100&page=${page}`);
    for (const repo of data.repositories) {
      if (isPublicRepository(repo)) githubRepos.add(repo.full_name);
    }
    if (data.repositories.length < 100) break;
  }

  const existing = await prisma.repo.findMany({
    where: { installationId: installationRowId },
    select: { id: true, fullName: true, enabled: true },
  });
  const existingByName = new Map(existing.map((repo) => [repo.fullName, repo]));

  const added: string[] = [];
  for (const fullName of githubRepos) {
    if (existingByName.has(fullName)) {
      continue;
    }
    await prisma.repo.create({
      data: { installationId: installationRowId, fullName },
    });
    added.push(fullName);
  }

  const revoked: string[] = [];
  for (const repo of existing) {
    if (githubRepos.has(repo.fullName) || !repo.enabled) continue;
    await prisma.repo.update({ where: { id: repo.id }, data: { enabled: false } });
    revoked.push(repo.fullName);
  }

  return { added, revoked, total: githubRepos.size };
}
