import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";

const userState = process.env.E2E_USER_A_STATE ?? "e2e/.auth/user-a.json";

test.describe("first-use dashboard UI", () => {
  test.skip(!existsSync(userState), "Run npm run e2e:auth first");
  test.use({ storageState: userState });

  test("run filters, search, and inspector tabs remain usable", async ({ page }) => {
    await page.goto("/dashboard/reviews");
    await expect(page.getByRole("heading", { name: "Runs" })).toBeVisible();
    await page.getByRole("navigation", { name: "Filter runs by type" }).getByRole("link", { name: "PR review" }).click();
    await expect(page).toHaveURL(/trigger=pr/);
    await page.getByRole("textbox", { name: "Search runs by repository or PR title" }).fill("no-such-repository-e2e");
    await page.getByRole("textbox", { name: "Search runs by repository or PR title" }).press("Enter");
    await expect(page.getByText("No runs match this filter.")).toBeVisible();
    await page.getByRole("link", { name: "Clear filters" }).click();
    await page.goto("/dashboard/reviews/e2e-review-user-a");
    await expect(page.getByRole("heading", { name: "E2E tenant isolation fixture" })).toBeVisible();
    await page.getByRole("tab", { name: /Findings/ }).click();
    await expect(page.getByRole("tab", { name: /Findings/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Trace" }).click();
    await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Output" }).click();
    await expect(page.getByRole("tab", { name: "Output" })).toHaveAttribute("aria-selected", "true");
  });

  test("repository filter, rules controls, and settings key state", async ({ page }) => {
    await page.goto("/dashboard/repositories");
    await expect(page.getByText("Public repositories only.", { exact: false })).toBeVisible();
    const filter = page.getByRole("textbox", { name: "Filter repositories by name" });
    await filter.fill("missing-e2e-repo");
    await expect(page.getByRole("button", { name: "Clear filter" })).toBeVisible();
    await page.getByRole("button", { name: "Clear filter" }).click();
    await expect(filter).toHaveValue("");
    const strictness = page.getByRole("combobox", { name: /Strictness/ });
    await expect(strictness).toBeVisible();
    const originalStrictness = await strictness.inputValue();
    const alternativeStrictness = originalStrictness === "relaxed" ? "balanced" : "relaxed";
    await strictness.selectOption(alternativeStrictness);
    await page.getByRole("button", { name: "Save rules" }).click();
    await expect(page.getByText("Rules saved")).toBeVisible();
    await page.reload();
    await expect(strictness).toHaveValue(alternativeStrictness);
    await strictness.selectOption(originalStrictness);
    await page.getByRole("button", { name: "Save rules" }).click();
    await expect(page.getByText("Rules saved")).toBeVisible();
    await expect(page.getByRole("switch", { name: /Pause reviews|Resume reviews/ })).toBeVisible();
    await page.goto("/dashboard/settings");
    await expect(page.getByRole("heading", { name: "LLM providers" })).toBeVisible();
    await page.getByRole("link", { name: "Usage & quotas" }).click();
    await expect(page).toHaveURL(/#usage-quotas$/);
    const addKey = page.getByRole("button", { name: "Add key" }).first();
    await addKey.click();
    await expect(page.getByRole("button", { name: "Save and verify" }).first()).toBeDisabled();
  });

  for (const width of [320, 768, 1440]) {
    test(`responsive navigation and keyboard at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/dashboard", "/dashboard/repositories", "/dashboard/reviews", "/dashboard/settings"]) {
        await page.goto(path);
        await expect(page.locator("main").last()).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} overflows at ${width}px`).toBeLessThanOrEqual(1);
      }
      const sidebarTrigger = page.locator('[data-sidebar="trigger"]');
      await sidebarTrigger.focus();
      await page.keyboard.press("Enter");
      if (width === 320) {
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
      } else {
        await expect(sidebarTrigger).toBeVisible();
      }
    });
  }
});

test("landing journey is readable at 320, 768, and 1440px", async ({ page }) => {
  test.setTimeout(60_000);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByText(/Public repositories only/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Install GitHub App" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Quickstart" })).toBeVisible();
    if (width === 320) {
      const previewTabs = page.getByRole("tablist", { name: "Review preview" });
      await previewTabs.getByRole("tab", { name: /diagram/i }).click();
      await expect(previewTabs.getByRole("tab", { name: /diagram/i })).toHaveAttribute("aria-selected", "true");
      await previewTabs.getByRole("tab", { name: /Q&A/ }).click();
      await expect(previewTabs.getByRole("tab", { name: /Q&A/ })).toHaveAttribute("aria-selected", "true");
      await previewTabs.getByRole("tab", { name: /PR review/ }).click();
      await expect(previewTabs.getByRole("tab", { name: /PR review/ })).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowRight");
      await expect(previewTabs.getByRole("tab", { name: /diagram/i })).toHaveAttribute("aria-selected", "true");
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `landing overflows at ${width}px`).toBeLessThanOrEqual(1);
  }
});
