/** Type augmentations for the GitHub fields we add to Auth.js sessions/tokens. */
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      login?: string | null;
      githubUserId?: string | null;
      avatarUrl?: string | null;
    } & DefaultSession["user"];
  }
  interface User {
    login?: string | null;
    githubUserId?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    login?: string;
    githubUserId?: string;
    avatarUrl?: string;
  }
}