import { githubApi, mintInstallationToken } from "./github/app";

export const PUBLIC_ONLY = "Only verified public repositories are supported";

export class RepositoryPolicyError extends Error {
  constructor() { super(PUBLIC_ONLY); }
}

export function isPublicRepository(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const repo = value as Record<string, unknown>;
  return repo.private === false &&
    (repo.visibility === undefined || repo.visibility === "public");
}

export async function requirePublicRepository(installationId: string, fullName: string) {
  if (!/^[\w-]+\/[\w.-]+$/.test(fullName)) throw new RepositoryPolicyError();
  try {
    const { token } = await mintInstallationToken(installationId, {
      repositories: [fullName.split("/")[1]],
      permissions: { metadata: "read" },
    });
    const repo = await githubApi<{ full_name: string; private: boolean; visibility?: string }>(
      token, `/repos/${fullName}`, { cache: "no-store", redirect: "error" },
    );
    if (!isPublicRepository(repo) || repo.full_name?.toLowerCase() !== fullName.toLowerCase()) {
      throw new RepositoryPolicyError();
    }
  } catch {
    throw new RepositoryPolicyError();
  }
}
