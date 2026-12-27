import { expect, test } from "@playwright/test";

test("a folder GitHub cannot be asked for is reported as GitHub being out of reach", async ({ page }) => {
  await page.route("https://api.github.com/**", (route) => route.abort());
  await page.goto("/");

  await page.locator("#github-open").click();
  await page.locator("#github-address").fill("https://github.com/acme/rigs");
  await page.locator("#github-load").click();

  await expect(page.locator("#github-error")).toHaveText("GitHub could not be reached.");
});
