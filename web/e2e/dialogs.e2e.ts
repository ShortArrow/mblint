import { expect, test } from "@playwright/test";
import { shot } from "./shot";

const RIG = 'schema_version = "2.0.0"\nname = "Desk"\nboard = "boards/asrock/x870_taichi_creator.toml"\n\n[bindings]\n';

const OPENERS: Record<string, (page: import("@playwright/test").Page) => Promise<void>> = {
  settings: (page) => page.locator("#settings-open").click(),
  github: (page) => page.locator("#github-open").click(),
  publish: async (page) => {
    await page.locator("#file").setInputFiles({ name: "desk.toml", mimeType: "application/toml", buffer: Buffer.from(RIG) });
    await page.locator("#notices [data-publish]").click();
  },
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

for (const [id, open] of Object.entries(OPENERS)) {
  test(`a click outside the ${id} dialog closes it, and a click inside it does not`, async ({ page }, testInfo) => {
    await open(page);
    const dialog = page.locator(`dialog#${id}`);
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, `dialog-${id}-open`);
    await dialog.locator("h2").click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog).toBeHidden();
  });
}
