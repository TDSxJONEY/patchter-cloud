import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";
import { existsSync } from "node:fs";

test.describe("release-readiness smoke tests", () => {
  test("renders the public landing page and primary installation path", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /autonomous pr reviews/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Install GitHub App" })).toHaveAttribute(
      "href",
      "https://github.com/apps/patchter-review/installations/new",
    );
    await expect(
      page.getByRole("navigation").getByRole("link", { name: "Security" }),
    ).toHaveAttribute("href", "#security");
  });

  test("protects dashboard and onboarding from anonymous access", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);

    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
  });

  test("sign out clears the session and protects dashboard routes", async ({ browser }) => {
    const userAState = process.env.E2E_USER_A_STATE ?? "e2e/.auth/user-a.json";
    test.skip(!existsSync(userAState), "Run npm run e2e:seed and npm run e2e:auth first");

    const context = await browser.newContext({ storageState: userAState });
    const page = await context.newPage();
    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();

    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);

    const cookies = await context.cookies();
    expect(cookies.some((cookie) => cookie.name.includes("authjs.session-token"))).toBe(false);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
    await context.close();
  });

  test("a second user cannot open the first user's review", async ({ browser }) => {
    const userBState = process.env.E2E_USER_B_STATE ?? "e2e/.auth/user-b.json";
    const reviewAId = process.env.E2E_USER_A_REVIEW_ID ?? "e2e-review-user-a";
    test.skip(
      !existsSync(userBState),
      "Run npm run e2e:seed and npm run e2e:auth first",
    );

    const context = await browser.newContext({ storageState: userBState });
    const page = await context.newPage();
    await page.goto(`/dashboard/reviews/${reviewAId}`);

    await expect(page.getByRole("button", { name: "Switch GitHub installation" })).toContainText(
      "e2e-user-b",
    );
    await expect(page.locator("body")).not.toContainText("E2E tenant isolation fixture");
    await expect(page.locator("body")).not.toContainText("e2e-user-a/private-repo");
    await context.close();
  });

  test("accepts a runner callback and deduplicates its retry", async ({ request }) => {
    const secret = process.env.E2E_RUNNER_SECRET;
    test.skip(!secret, "Set E2E_RUNNER_SECRET after running the seeded callback fixture");

    const jobId = process.env.E2E_CALLBACK_JOB_ID ?? "e2e-callback-job";
    const exp = Math.floor(Date.now() / 1000) + 600;
    const token = createHmac("sha256", secret!)
      .update(`${jobId}.${exp}`)
      .digest("base64url");
    const headers = { Authorization: `Bearer ${jobId}.${exp}.${token}` };
    const payload = {
      status: "success",
      summary: "E2E callback completed",
      provider: "e2e",
      tokens: 12,
    };

    const first = await request.post(`/api/jobs/${jobId}/callback`, { headers, data: payload });
    expect(first.ok()).toBeTruthy();
    await expect(first.json()).resolves.toEqual({ ok: true });

    const retry = await request.post(`/api/jobs/${jobId}/callback`, { headers, data: payload });
    expect(retry.ok()).toBeTruthy();
    await expect(retry.json()).resolves.toEqual({ ok: true, deduped: true });
  });

  test("verifies webhook signatures before accepting an event", async ({ request }) => {
    const secret = process.env.E2E_WEBHOOK_SECRET;
    test.skip(!secret, "Set E2E_WEBHOOK_SECRET in the local deployment environment");

    const body = JSON.stringify({ action: "ping" });
    const signature = `sha256=${createHmac("sha256", secret!).update(body).digest("hex")}`;
    const headers = {
      "content-type": "application/json",
      "x-github-event": "ping",
      "x-github-delivery": "e2e-ping",
      "x-hub-signature-256": signature,
    };
    const accepted = await request.post("/api/webhooks/github", { headers, data: body });
    expect(accepted.status()).toBe(200);
    await expect(accepted.json()).resolves.toMatchObject({ ok: true, handled: false });

    const rejected = await request.post("/api/webhooks/github", {
      headers: { ...headers, "x-hub-signature-256": "sha256=bad" },
      data: body,
    });
    expect(rejected.status()).toBe(401);
  });
});
