import { expect, type Page, test } from "@playwright/test";

const BOARD = "boards/asrock/z890_steel_legend_wifi.toml";
const RIG = `schema_version = "2.0.0"\nname = "Early"\nboard = "${BOARD}"\n\n[bindings]\nPCIE2 = "local/broken.toml"\n`;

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

/** Opens the page on the Steel Legend board with `broken.toml` loaded, a file the page cannot read. */
async function withUnreadableFile(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await load(page, "broken.toml", "not = [toml");
  await expect(page.locator("#notices")).toContainText(/broken\.toml: \S/);
}

test("given a loaded file that cannot be read, when a rig that names it is loaded, then the bracket stays and the page says the rig names a file that cannot be read", async ({
  page,
}) => {
  await withUnreadableFile(page);

  await load(page, "early.toml", RIG);

  await expect(page.locator('[data-rig="local/early.toml"]')).toBeVisible();
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
  await expect(page.locator("#notices")).toContainText("early.toml names files that cannot be read: local/broken.toml");
});

test("given an open rig that names a loaded file that cannot be read, when a part is placed, then the rig's text keeps the line that names the file", async ({
  page,
}) => {
  await withUnreadableFile(page);
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "early.toml", RIG);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/broken\.toml"$/m);
});

test("given an open rig that names a loaded file that cannot be read, when a file of that name that can be read is loaded and another part is placed, then the device is in its socket and the rig's text keeps its line", async ({
  page,
}) => {
  await withUnreadableFile(page);
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "early.toml", RIG);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await load(page, "broken.toml", CARD);
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/broken\.toml"$/m);
});
