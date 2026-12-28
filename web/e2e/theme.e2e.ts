import { expect, test } from "@playwright/test";
import { shot } from "./shot";

test.use({ colorScheme: "dark" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

test("the page opens in the system's theme, and the toolbar's button switches it and keeps it after a reload", async ({ page }, testInfo) => {
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await shot(page, testInfo, "theme-dark");
  await page.locator("#theme").click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await shot(page, testInfo, "theme-light");
});

test("the settings show the theme chosen, and choosing System follows the system again", async ({ page }) => {
  const html = page.locator("html");
  await page.locator("#theme").click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.locator("#settings-open").click();
  await expect(page.locator("input[name=theme][value=light]")).toBeChecked();
  await page.locator("input[name=theme][value=system]").check();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.locator("#settings-open").click();
  await expect(page.locator("input[name=theme][value=system]")).toBeChecked();
});

test("the settings' checkbox shows the names of the controls, and keeps them after a reload", async ({ page }) => {
  const html = page.locator("html");
  await page.locator("#settings-open").click();
  await expect(page.locator("#labels")).not.toBeChecked();
  await page.locator("#labels").check();
  await expect(html).toHaveAttribute("data-labels", "on");
  await page.reload();
  await expect(html).toHaveAttribute("data-labels", "on");
});
