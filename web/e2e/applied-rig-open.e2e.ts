import { expect, type Page, test } from "@playwright/test";

const BOARD = "boards/asrock/z890_steel_legend_wifi.toml";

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

/** The text of a rig named `name` on the Steel Legend board with the binding lines `bindings`. */
function rig(name: string, bindings: string): string {
  return `schema_version = "2.0.0"\nname = "${name}"\nboard = "${BOARD}"\n\n[bindings]\n${bindings}`;
}

/** The text in the editor. */
async function editorText(page: Page): Promise<string> {
  return (await page.locator("#editor .cm-content").innerText()).replaceAll(" ", " ");
}

/** Loads into the page a file named `name` holding `text`, as the file control does. */
async function load(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

/** Loads a card and the rigs A, which binds it, and B, which binds nothing, and opens A in the editor. */
async function openRigA(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "late-card.toml", CARD);
  await load(page, "a.toml", rig("A", 'PCIE2 = "local/late-card.toml"\n'));
  await load(page, "b.toml", rig("B", ""));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
}

test("given a rig open in the editor, when another rig is applied from the rigs and a part is placed, then the editor shows the applied rig, the page says so, and the first rig's text is as it was", async ({
  page,
}) => {
  await openRigA(page);

  await page.locator('[data-rig="local/b.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");
  await expect(page.locator("#notices")).toContainText("local/b.toml was applied and is open in the editor in place of local/a.toml.");
  expect(await editorText(page)).toContain('name = "B"');
  await expect(page.locator('[data-socket="PCIE2"]')).not.toContainText("Late card");
  await page.locator('[data-part="local/late-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();
  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/late-card\.toml"$/m);

  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toMatch(/^PCIE2 = "local\/late-card\.toml"$/m);
  expect(await editorText(page)).not.toMatch(/^PCIE1 = /m);
});

test("given an edit to the open rig still waiting, when another rig is applied from the rigs, then the first rig's file holds the edit", async ({
  page,
}) => {
  await openRigA(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n# keep me");

  await page.locator('[data-rig="local/b.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");

  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toContain("# keep me");
});

test("given an open rig that holds text the page did not take, when another rig is chosen from the rigs, then it is not applied, the page says the change was not applied, and the text stays", async ({
  page,
}) => {
  await openRigA(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\nPCIE3 = ");

  await page.locator('[data-rig="local/b.toml"]').click();

  await expect(page.locator("#notices")).toContainText("The change was not applied");
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  expect(await editorText(page)).toContain("PCIE3 = ");
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
});

test("given an open rig that names a file not loaded and an edit to it still waiting, when another rig is chosen from the rigs, then the page says nothing about the first rig", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "late-card.toml", CARD);
  await load(page, "a.toml", rig("A", 'PCIE2 = "local/absent.toml"\n'));
  await load(page, "b.toml", rig("B", ""));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n# keep me");

  await page.locator('[data-rig="local/b.toml"]').click();

  await expect(page.locator("#notices")).toContainText("local/b.toml was applied and is open in the editor in place of local/a.toml.");
  await expect(page.locator("#notices")).not.toContainText("absent.toml");
});

test("given another rig chosen from the rigs while a rig is open, when undo is pressed in the editor, then the editor keeps the chosen rig's text", async ({
  page,
}) => {
  await openRigA(page);
  await page.locator('[data-rig="local/b.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");
  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');

  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+z");

  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
  await expect(page.locator("#editor .cm-content")).not.toContainText('name = "A"');
});
