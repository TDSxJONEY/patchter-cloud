import { expect, test } from "@playwright/test";

test.describe("release-readiness smoke tests", () => {
  test("renders the public landing page and primary installation path", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /autonomous pr reviews/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Install GitHub App" })).toHaveAttribute(
      "href",
      "https://github.com/apps/patchter-review/installations/new",
    );
    await expect(page.getByRole("link", { name: "Security" })).toHaveAttribute("href", "#security");
  });

  test("protects dashboard and onboarding from anonymous access", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);

    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
  });

  test("a second user cannot open the first user's review", async ({ browser }) => {
    const userBState = process.env.E2E_USER_B_STATE;
    const reviewAId = process.env.E2E_USER_A_REVIEW_ID;
    test.skip(
      !userBState || !reviewAId,
      "Set E2E_USER_B_STATE and E2E_USER_A_REVIEW_ID in the seeded two-user environment",
    );

    const context = await browser.newContext({ storageState: userBState });
    const page = await context.newPage();
    await page.goto(`/dashboard/reviews/${reviewAId}`);

    await expect(page.getByText("We could not find that run.")).toBeVisible();
    await context.close();
  });
});
