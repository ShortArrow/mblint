import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

const STEEL = "boards/asrock/z890_steel_legend_wifi.toml";
const BOARD = new URL("../../data/boards/asrock/z890_steel_legend_wifi.toml", import.meta.url);

/** The notice for a file named `name` of schema version 9.9.9 that did not replace the earlier file of its name. */
function kept(name: string): string {
  return `${name}: schema_version is "9.9.9"; mblint reads "2.0.0"; the earlier file is kept`;
}

/** Loads into the page a file named `name` holding `text`, as the file control does. */
async function load(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

test("given a loaded board in use, when a file of its name that cannot be read is loaded, then the board stays and a notice says the earlier file is kept", async ({
  page,
}) => {
  const mine = (await readFile(BOARD, "utf8")).replace('model = "Z890 Steel Legend WiFi"', 'model = "Mine"');
  await page.goto("/");
  await load(page, "mine.toml", mine);
  const board = page.locator('[data-board="local/mine.toml"]');
  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine");

  await load(page, "mine.toml", mine.replace('schema_version = "2.0.0"', 'schema_version = "9.9.9"'));

  await expect(page.locator("#notices .notice")).toHaveCount(1);
  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine");
  await expect(page.locator("#notices .notice")).toHaveText([kept("mine.toml")]);
});

test("given a loaded rig open in the editor, when a file of its name that cannot be read is loaded, then the notice that the earlier file is kept is shown", async ({
  page,
}) => {
  const rig = `schema_version = "2.0.0"\nname = "Mine"\nboard = "${STEEL}"\n\n[bindings]\n`;
  await page.goto("/");
  await load(page, "mine-rig.toml", rig);
  await page.locator('[data-edit="local/mine-rig.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/mine-rig.toml");

  await load(page, "mine-rig.toml", rig.replace("2.0.0", "9.9.9"));

  await expect(page.locator("#notices .notice")).toHaveText([kept("mine-rig.toml")]);
  await expect(page.locator('[data-rig="local/mine-rig.toml"]')).toHaveClass(/selected/);
  await expect(page.locator(`[data-board="${STEEL}"]`)).toHaveClass(/selected/);
});

test("given a card made on the page, when a file of its name that cannot be read is loaded, then the card stays in the parts and in its socket and a notice says so", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await page.locator("#editor-close").click();
  const card = page.locator('[data-part="local/new-card.toml"]');
  await card.click();
  await page.locator('[data-socket="PCIE1"]').click();
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");

  await load(page, "new-card.toml", 'schema_version = "9.9.9"\n');

  await expect(page.locator("#notices .notice")).toHaveCount(1);
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
  await expect(card).toContainText("New card");
  await expect(page.locator("#notices .notice")).toHaveText([kept("new-card.toml")]);
});

test("given a loaded board in use, when a file of its name that is not TOML is loaded, then the board stays and the notice ends by saying the earlier file is kept", async ({
  page,
}) => {
  const mine = (await readFile(BOARD, "utf8")).replace('model = "Z890 Steel Legend WiFi"', 'model = "Mine"');
  await page.goto("/");
  await load(page, "mine.toml", mine);
  const board = page.locator('[data-board="local/mine.toml"]');
  await expect(board).toHaveClass(/selected/);

  await load(page, "mine.toml", 'schema_version = "2.0.0"\nvendor =\n');

  await expect(page.locator("#notices .notice")).toHaveText([/^mine\.toml: .*; the earlier file is kept$/s]);
  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine");
});

test("given a loaded rig open in the editor with text typed into it, when a file of its name that cannot be read is loaded, then the typed text stays in the editor", async ({
  page,
}) => {
  const rig = `schema_version = "2.0.0"\nname = "Mine"\nboard = "${STEEL}"\n\n[bindings]\n`;
  await page.goto("/");
  await load(page, "mine-rig.toml", rig);
  await page.locator('[data-edit="local/mine-rig.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/mine-rig.toml");
  await page.locator("#editor .cm-content").click();
  await page.keyboard.type("typed = = here");
  await expect(page.locator("#editor .cm-content")).toContainText("typed = = here");

  await load(page, "mine-rig.toml", rig.replace("2.0.0", "9.9.9"));

  await expect(page.locator('[data-rig="local/mine-rig.toml"]')).toBeVisible();
  await expect(page.locator("#editor .cm-content")).toContainText("typed = = here");
  await expect(page.locator("#notices")).toContainText(kept("mine-rig.toml"));
});

test("given a loaded board and a loaded rig open in the editor, when one load holds an unreadable file of the board's name and a readable file of the rig's, then the notice that the board is kept is shown", async ({
  page,
}) => {
  const mine = (await readFile(BOARD, "utf8")).replace('model = "Z890 Steel Legend WiFi"', 'model = "Mine"');
  const rig = `schema_version = "2.0.0"\nname = "Mine"\nboard = "${STEEL}"\n\n[bindings]\n`;
  await page.goto("/");
  await load(page, "mine.toml", mine);
  await load(page, "mine-rig.toml", rig);
  await page.locator('[data-edit="local/mine-rig.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/mine-rig.toml");

  await page.locator("#file").setInputFiles([
    { name: "mine.toml", mimeType: "application/toml", buffer: Buffer.from('schema_version = "9.9.9"\n') },
    { name: "mine-rig.toml", mimeType: "application/toml", buffer: Buffer.from(rig.replace('"Mine"', '"Mine, revised"')) },
  ]);

  await expect(page.locator('[data-rig="local/mine-rig.toml"]')).toContainText("Mine, revised");
  await expect(page.locator("#notices")).toContainText(kept("mine.toml"));
  await expect(page.locator('[data-board="local/mine.toml"]')).toContainText("Mine");
});

test("given a loaded board in use, when a readable file of its name is loaded, then it replaces the earlier file", async ({ page }) => {
  const mine = (await readFile(BOARD, "utf8")).replace('model = "Z890 Steel Legend WiFi"', 'model = "Mine"');
  await page.goto("/");
  await load(page, "mine.toml", mine);
  const board = page.locator('[data-board="local/mine.toml"]');
  await expect(board).toContainText("Mine");

  await load(page, "mine.toml", mine.replace('model = "Mine"', 'model = "Mine, revised"'));

  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine, revised");
  await expect(page.locator("#notices .notice")).toHaveCount(0);
});
