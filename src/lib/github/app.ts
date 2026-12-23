/**
 * GitHub App identity: JWT minting and installation tokens.
 *
 * The private key lives ONLY here, server-side. It signs a 10-minute JWT that
 * proves "I am the app", which is exchanged for a 1-hour per-installation
 * token. Everything repo-facing (dispatch, PR reads, comment posting) uses
 * installation tokens — never the key, never a user token.
 */

import jwt from "jsonwebtoken";
import { normalizePrivateKey, requireEnv } from "../env";

const API_ROOT = "https://api.github.com";
const API_HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "patchter-cloud",
};

export class GitHubAppError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "GitHubAppError";
  }
}

/** Mint the app JWT: RS256, iss = App ID, 10-minute lifetime (GitHub's max). */
export function createAppJwt(): string {
  const now = Math.floor(Date.now() / 1000);
  const privateKey = normalizePrivateKey(requireEnv("GITHUB_APP_PRIVATE_KEY"));
  return jwt.sign(
    { iat: now - 30, exp: now + 9 * 60, iss: requireEnv("GITHUB_APP_ID") },
    privateKey,
    { algorithm: "RS256" },
  );
}

/** Exchange the app JWT for a 1-hour installation token. */
export async function mintInstallationToken(
  installationId: string,
  scope?: { repositories: [string]; permissions: Record<string, "read" | "write"> },
): Promise<{ token: string; expiresAt: Date }> {
  const response = await fetch(
    `${API_ROOT}/app/installations/${encodeURIComponent(installationId)}/access_tokens`,
    {
      method: "POST",
      headers: {
        ...API_HEADERS,
        Authorization: `Bearer ${createAppJwt()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(scope),
    },
  );
  if (!response.ok) {
    throw new GitHubAppError(
      `installation token mint failed: ${response.status}`,
      response.status,
    );
  }
  const data = (await response.json()) as { token: string; expires_at: string };
  return { token: data.token, expiresAt: new Date(data.expires_at) };
}

/** The runner and the customer's repository can belong to different accounts. */
export async function mintRunnerToken(repo: string): Promise<string> {
  const name = repo.split("/")[1];
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || name === "." || name === "..") {
    throw new Error("RUNNER_REPO must be owner/repository");
  }
  const installation = await githubApi<{ id: number; suspended_at: string | null }>(
    createAppJwt(),
    `/repos/${repo}/installation`,
  );
  if (!Number.isSafeInteger(installation.id) || installation.id <= 0 || installation.suspended_at) {
    throw new Error("Runner repository requires an active GitHub App installation");
  }
  const { token } = await mintInstallationToken(String(installation.id), {
    repositories: [name],
    permissions: { actions: "write" },
  });
  return token;
}

/** Authenticated GitHub API call with an app JWT or installation token. */
export async function githubApi<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: {
      ...API_HEADERS,
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    throw new GitHubAppError(`api ${path} failed: ${response.status}`, response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** List the app's installations (used to verify runner-repo coverage). */
export async function listInstallations(): Promise<
  Array<{ id: number; account: { login: string }; repository_selection: string }>
> {
  const response = await fetch(`${API_ROOT}/app/installations`, {
    headers: { ...API_HEADERS, Authorization: `Bearer ${createAppJwt()}` },
  });
  if (!response.ok) {
    throw new GitHubAppError(`list installations failed: ${response.status}`, response.status);
  }
  return (await response.json()) as Array<{
    id: number;
    account: { login: string };
    repository_selection: string;
  }>;
}

/** List installations the signed-in GitHub user can access through OAuth. */
export async function listUserInstallations(
  userAccessToken: string,
): Promise<Array<{ id: number; account: { login: string }; repository_selection: string }>> {
  const installations: Array<{
    id: number;
    account: { login: string };
    repository_selection: string;
  }> = [];

  for (let page = 1; ; page += 1) {
    const response = await fetch(`${API_ROOT}/user/installations?per_page=100&page=${page}`, {
      headers: { ...API_HEADERS, Authorization: `Bearer ${userAccessToken}` },
    });
    if (!response.ok) {
      throw new GitHubAppError(`list user installations failed: ${response.status}`, response.status);
    }
    const data = (await response.json()) as {
      installations?: Array<{
        id: number;
        account: { login: string };
        repository_selection: string;
      }>;
    };
    const pageInstallations = data.installations ?? [];
    installations.push(...pageInstallations);
    if (pageInstallations.length < 100) return installations;
  }
}
