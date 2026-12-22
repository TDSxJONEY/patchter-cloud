/**
 * Auth.js v5 configured for GitHub App OAuth.
 *
 * The GitHub App doubles as an OAuth app: users sign in with the App's
 * Client ID/Secret. The OAuth callback also carries `installation_id` when
 * "request authorization during installation" is on — but we deliberately do
 * NOT parse it here (Auth.js strips query params). Instead, after login the
 * dashboard lists the user's installations via the App API and links them.
 * That survives every callback shape and needs no URL parsing.
 */

import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { requireEnv } from "./env";
import { syncUserAndInstallations } from "./auth-sync";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    GitHub({
      clientId: requireEnv("AUTH_GITHUB_ID"),
      clientSecret: requireEnv("AUTH_GITHUB_SECRET"),
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  session: { strategy: "jwt" },
  trustHost: true,
  callbacks: {
    // Used by src/proxy.ts: anonymous requests to /dashboard/* redirect to
    // sign-in. Without this callback, `auth` as middleware passes everything
    // through (it only *attaches* the session).
    authorized({ auth }) {
      return !!auth?.user;
    },
    async signIn({ account, profile }) {
      const gh = profile as { id?: number; login?: string; avatar_url?: string };
      if (gh.id === undefined) return true; // no profile: let auth proceed, sync skips
      const accessToken = account?.access_token;
      if (!accessToken) {
        console.error("[auth] GitHub OAuth access token missing; installations not synced");
        return false;
      }
      try {
        await syncUserAndInstallations({
          githubUserId: String(gh.id),
          login: gh.login ?? "",
          avatarUrl: gh.avatar_url,
          accessToken,
        });
      } catch (error) {
        // Do not issue a session with stale or unknown installation ownership.
        console.error("[auth] installation sync failed:", error);
        return false;
      }
      return true;
    },
    async jwt({ token, profile }) {
      // GitHub's numeric user id + login + avatar ride on the OAuth profile.
      if (profile) {
        const gh = profile as { id?: number; login?: string; avatar_url?: string };
        if (gh.id !== undefined) token.githubUserId = String(gh.id);
        if (gh.login) token.login = gh.login;
        if (gh.avatar_url) token.avatarUrl = gh.avatar_url;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.login = (token.login as string) ?? null;
        session.user.githubUserId = (token.githubUserId as string) ?? null;
        session.user.avatarUrl = (token.avatarUrl as string) ?? null;
      }
      return session;
    },
  },
});
