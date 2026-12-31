import { expect, test, type Page } from "@playwright/test";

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

/** Loads the rigs A and B and opens A, then leaves the caret in the editor. */
async function openA(page: Page): Promise<void> {
  await page.goto("/");
  await load(page, "a.toml", rig("A"));
  await load(page, "b.toml", rig("B"));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toContain('name = "A"');
  await page.locator("#editor .cm-content").click();
}

/** Opens B in the editor and leaves the caret in the editor. */
async function openB(page: Page): Promise<void> {
  await page.locator('[data-edit="local/b.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");
  await expect.poll(() => editorText(page)).toContain('name = "B"');
  await page.locator("#editor .cm-content").click();
}

/** The text of a rig named `name` on the board. */
function rig(name: string): string {
  return `schema_version = "2.0.0"\nname = "${name}"\nboard = "${BOARD}"\n\n[bindings]\n`;
}

/** The text in the editor. */
async function editorText(page: Page): Promise<string> {
  return (await page.locator("#editor .cm-content").innerText()).replaceAll(" ", " ");
}

/** Loads into the page a file named `name` holding `text`, as the file control does. */
async function load(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

test("given a file opened in the editor after another, when undo is pressed in the editor, then the editor and the file keep the text of the file that is open", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "a.toml", rig("A"));
  await load(page, "b.toml", rig("B"));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await page.locator('[data-edit="local/b.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");
  await expect.poll(() => editorText(page)).toContain('name = "B"');

  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+z");
  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
  await expect(page.locator("#editor .cm-content")).not.toContainText('name = "A"');
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await page.locator('[data-edit="local/b.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");

  await expect.poll(() => editorText(page)).toContain('name = "B"');
});

test("given text typed into a file opened after another, when undo is pressed, then the typing is undone and the text is the open file's", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "a.toml", rig("A"));
  await load(page, "b.toml", rig("B"));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await page.locator('[data-edit="local/b.toml"]').click();
  await expect.poll(() => editorText(page)).toContain('name = "B"');
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("# typed");
  await expect.poll(() => editorText(page)).toContain("# typed");

  await page.keyboard.press("Control+z");

  await expect.poll(() => editorText(page)).not.toContain("# typed");
  expect(await editorText(page)).toContain('name = "B"');
});

test("given text deleted from one file, when another file is opened and undo is pressed, then the deleted text does not come into the open file", async ({
  page,
}) => {
  await openA(page);
  await page.keyboard.press("Control+End");
  await page.keyboard.type("# gone");
  await expect.poll(() => editorText(page)).toContain("# gone");
  for (let i = 0; i < 6; i++) await page.keyboard.press("Backspace");
  await expect.poll(() => editorText(page)).not.toContain("# gone");
  await openB(page);

  await page.keyboard.press("Control+z");

  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
  await expect(page.locator("#editor .cm-content")).not.toContainText("# gone");
});

test("given typing undone in one file, when another file is opened and redo is pressed, then the typing does not come into the open file", async ({
  page,
}) => {
  await openA(page);
  await page.keyboard.press("Control+End");
  await page.keyboard.type("# typed");
  await expect.poll(() => editorText(page)).toContain("# typed");
  await page.keyboard.press("Control+z");
  await expect.poll(() => editorText(page)).not.toContain("# typed");
  await openB(page);

  await page.keyboard.press("Control+y");

  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
  await expect(page.locator("#editor .cm-content")).not.toContainText("# typed");
});

test("given a part placed into the open rig, when undo is pressed in the editor, then the line the page wrote is gone", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "late-card.toml", CARD);
  await load(page, "a.toml", rig("A"));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await page.locator('[data-part="local/late-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();
  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/late-card\.toml"$/m);

  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+z");

  await expect.poll(() => editorText(page)).not.toMatch(/^PCIE1 = /m);
});
