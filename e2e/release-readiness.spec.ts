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

  test("avatar menu opens, navigates to Reviews, and signs out", async ({ browser }) => {
    const userAState = process.env.E2E_USER_A_STATE ?? "e2e/.auth/user-a.json";
    test.skip(!existsSync(userAState), "Run npm run e2e:seed and npm run e2e:auth first");

    const context = await browser.newContext({ storageState: userAState });
    const page = await context.newPage();
    await page.goto("/dashboard");
    const accountMenu = page.locator('[data-slot="dropdown-menu-trigger"][aria-label="Account menu"]');
    await expect(accountMenu).toBeVisible();

    await accountMenu.click();
    await expect(accountMenu).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator('[data-slot="dropdown-menu-content"]')).toBeVisible();
    await expect(page.getByText("Sign out", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Runs" }).click();
    await expect(page).toHaveURL(/\/dashboard\/reviews$/);
    await expect(page.getByRole("heading", { name: "Runs" })).toBeVisible();

    await accountMenu.click();
    await expect(accountMenu).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator('[data-slot="dropdown-menu-content"]')).toBeVisible();
    await page.getByText("Sign out", { exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await expect.poll(async () =>
      (await context.cookies()).some((cookie) => cookie.name.includes("authjs.session-token")),
    ).toBe(false);

    const dashboardResponse = await context.request.get("/dashboard");
    expect(dashboardResponse.url()).toMatch(/\/api\/auth\/signin/);
    const onboardingResponse = await context.request.get("/onboarding");
    expect(onboardingResponse.url()).toMatch(/\/api\/auth\/signin/);
    await context.close();
  });

  test("hosted tier shows its applied limit in Settings", async ({ browser }) => {
    const userAState = process.env.E2E_USER_A_STATE ?? "e2e/.auth/user-a.json";
    test.skip(!existsSync(userAState), "Run npm run e2e:seed and npm run e2e:auth first");

    const context = await browser.newContext({ storageState: userAState });
    const page = await context.newPage();
    await page.goto("/dashboard/settings");
    await expect(page.getByText(/Free Hosted Tier · 10 reviews\/day/)).toBeVisible();
    await expect(page.getByText(/50\/day/)).toHaveCount(0);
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

  test("rejects a callback without a valid job capability", async ({ request }) => {
    const response = await request.post("/api/jobs/e2e-callback-job/callback", {
      headers: { Authorization: "Bearer e2e-callback-job.0.invalid" },
      data: { status: "success", summary: "must not persist" },
    });
    expect(response.status()).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "invalid job token" });
  });

  test("verifies webhook signatures before accepting an event", async ({ request }) => {
    const secret = process.env.E2E_WEBHOOK_SECRET ?? process.env.GITHUB_WEBHOOK_SECRET;
    test.skip(!secret, "Set E2E_WEBHOOK_SECRET or GITHUB_WEBHOOK_SECRET for the local server");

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
