import { expect, test } from "@playwright/test";

const TAICHI = "boards/asrock/x870_taichi_creator.toml";
const RIG = `schema_version = "9.9.9"\nname = "Later"\nboard = "${TAICHI}"\n\n[bindings]\n`;

test("given the page, when a file of another schema version is loaded, then a notice names the file and the version and no rig is applied", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();

  await page.locator("#file").setInputFiles({ name: "later.toml", mimeType: "application/toml", buffer: Buffer.from(RIG) });

  const notice = page.locator("#notices .notice");
  await expect(notice).toHaveCount(1);
  await expect(notice).toContainText("later.toml");
  await expect(notice).toContainText('schema_version is "9.9.9"');
  await expect(page.locator("#notices [data-publish]")).toHaveCount(0);
});
