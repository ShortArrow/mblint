import { expect, test, type Page } from "@playwright/test";

const BOARD = "boards/asrock/z890_steel_legend_wifi.toml";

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
