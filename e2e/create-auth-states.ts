import { mkdir, writeFile } from "node:fs/promises";
import { encode } from "next-auth/jwt";

const secret = process.env.AUTH_SECRET;
if (!secret) throw new Error("AUTH_SECRET is required");
const authSecret = secret;

const baseUrl = new URL(process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000");
const secure = baseUrl.protocol === "https:";
const cookieName = secure ? "__Secure-authjs.session-token" : "authjs.session-token";
const outputDir = process.env.E2E_AUTH_DIR ?? "e2e/.auth";

async function writeState(fileName: string, githubUserId: string, login: string) {
  const value = await encode({
    secret: authSecret,
    salt: cookieName,
    token: { sub: `e2e-${login}`, githubUserId, login, avatarUrl: null },
  });
  await writeFile(
    `${outputDir}/${fileName}`,
    JSON.stringify({
      cookies: [{
        name: cookieName,
        value,
        domain: baseUrl.hostname,
        path: "/",
        expires: -1,
        httpOnly: true,
        secure,
        sameSite: "Lax",
      }],
      origins: [],
    }, null, 2),
  );
}

async function main() {
  await mkdir(outputDir, { recursive: true });
  await writeState("user-a.json", "e2e-github-user-a", "user-a");
  await writeState("user-b.json", "e2e-github-user-b", "user-b");
  console.log(`Wrote Auth.js E2E states to ${outputDir}`);
}

main();
