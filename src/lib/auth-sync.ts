/**
 * Login-time sync: user row + installation rows.
 *
 * Deliberately syncs ALL of the app's installations to the signing-in user via
 * the App API (not the user's OAuth token — we don't store that). Correct for
 * a personal/single-account app; a multi-tenant version filters by
 * installation account ownership. Never blocks login: a GitHub API failure is
 * logged and the dashboard simply shows fewer rows until the next sign-in.
 */

import { prisma } from "./db";
import { listUserInstallations } from "./github/app";

export async function syncUserAndInstallations(input: {
  githubUserId: string;
  login: string;
  avatarUrl?: string;
  accessToken: string;
}): Promise<void> {
  const user = await prisma.user.upsert({
    where: { githubUserId: input.githubUserId },
    create: {
      githubUserId: input.githubUserId,
      login: input.login,
      avatarUrl: input.avatarUrl ?? null,
    },
    update: { login: input.login, avatarUrl: input.avatarUrl ?? null },
  });

  const installations = await listUserInstallations(input.accessToken);
  const rows = [];
  for (const installation of installations) {
    const row = await prisma.installation.upsert({
      where: { appInstallationId: String(installation.id) },
      create: {
        appInstallationId: String(installation.id),
        accountLogin: installation.account.login,
      },
      update: { accountLogin: installation.account.login },
    });
    rows.push(row);
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { installations: { set: rows.map((row) => ({ id: row.id })) } },
  });
}
