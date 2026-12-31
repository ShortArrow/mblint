import { expect, test } from "@playwright/test";

const MARKUP = `<img id="injected" src="x">`;
const TAICHI = "boards/asrock/x870_taichi_creator.toml";

const CARD = `schema_version = "2.0.0"
id = "marked_card"
name = '${MARKUP}'
type = "card"

[interface]
protocol = "pcie"
generation = 4
lanes = 16

[physical]
edge = "x16"
thickness_slots = 2
length_mm = 250
`;

const RIG = `schema_version = "2.0.0"\nname = '${MARKUP}'\nboard = "${TAICHI}"\n\n[bindings]\n`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

test("names in loaded files are drawn as text, not as markup", async ({ page }) => {
  await page.locator("#file").setInputFiles([
    { name: "card.toml", mimeType: "application/toml", buffer: Buffer.from(CARD) },
    { name: "rig.toml", mimeType: "application/toml", buffer: Buffer.from(RIG) },
    { name: `${MARKUP}.toml`, mimeType: "application/toml", buffer: Buffer.from("not = [toml") },
  ]);

  await expect(page.locator("#parts")).toContainText(MARKUP);
  await expect(page.locator("#rigs")).toContainText(MARKUP);
  await expect(page.locator("#notices")).toContainText(MARKUP);
  await expect(page.locator("#injected")).toHaveCount(0);
});
