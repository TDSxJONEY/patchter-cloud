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
    async jwt({ token, profile }) {
      // GitHub's numeric user id + login ride on the OAuth profile.
      if (profile) {
        const gh = profile as { id?: number; login?: string };
        if (gh.id !== undefined) token.githubUserId = String(gh.id);
        if (gh.login) token.login = gh.login;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.login = (token.login as string) ?? null;
        session.user.githubUserId = (token.githubUserId as string) ?? null;
      }
      return session;
    },
  },
});