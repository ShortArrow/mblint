import { expect, type Page, test } from "@playwright/test";

const CARD = `schema_version = "2.0.0"
id = "late_card"
name = "Late card"
type = "card"

[interface]
protocol = "pcie"
generation = 4
lanes = 4

[physical]
edge = "x4"
thickness_slots = 1
length_mm = 120
`;

/** The text in the editor. */
async function editorText(page: Page): Promise<string> {
  return (await page.locator("#editor .cm-content").innerText()).replaceAll(" ", " ");
}

/** Loads into the page a file named `name` holding `text`, as the file control does. */
async function load(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

test("given an open rig that names a device not yet loaded, when the device's file is loaded and another part is placed, then the rig's text keeps the device's binding", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  const board = "boards/asrock/z890_steel_legend_wifi.toml";
  await page.locator(`[data-board="${board}"]`).click();
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "early.toml", `schema_version = "2.0.0"\nname = "Early"\nboard = "${board}"\n\n[bindings]\nPCIE2 = "local/late-card.toml"\n`);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await load(page, "late-card.toml", CARD);
  await expect(page.locator('[data-part="local/late-card.toml"]')).toBeVisible();
  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  expect(await editorText(page)).toContain('PCIE2 = "local/late-card.toml"');
});

test("given an open rig that names a device not yet loaded, when the device's file is loaded, then the device is in the socket the rig names", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  const board = "boards/asrock/z890_steel_legend_wifi.toml";
  await page.locator(`[data-board="${board}"]`).click();
  await load(page, "early.toml", `schema_version = "2.0.0"\nname = "Early"\nboard = "${board}"\n\n[bindings]\nPCIE2 = "local/late-card.toml"\n`);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");
  await expect(page.locator('[data-socket="PCIE2"]')).not.toContainText("Late card");

  await load(page, "late-card.toml", CARD);

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  expect(await editorText(page)).toContain('PCIE2 = "local/late-card.toml"');
});
