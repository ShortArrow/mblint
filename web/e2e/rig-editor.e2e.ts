import { expect, type Page, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** The text in the editor. */
async function editorText(page: Page): Promise<string> {
  return (await page.locator("#editor .cm-content").innerText()).replaceAll(" ", " ");
}

/** Creates a card, then a rig on the chosen board, which opens in the editor. */
async function cardAndRig(page: Page): Promise<void> {
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await page.locator('[data-new="rig"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-rig.toml");
}

/** Places the new card in the PCIe slot `PCIE1` by selecting it and then the socket. */
async function placeCard(page: Page): Promise<void> {
  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

test("placing a part writes it into the rig open in the editor, keeping a comment typed there", async ({ page }) => {
  await cardAndRig(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n# keep me");
  await page.waitForTimeout(400);

  await placeCard(page);

  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  expect(await editorText(page)).toContain("# keep me");
});

test("clearing the rig empties the bindings of the rig open in the editor", async ({ page }) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain("PCIE1");

  await page.locator("#clear").click();

  await expect.poll(() => editorText(page)).not.toContain("PCIE1");
});

test("opening a rig in the editor applies it", async ({ page }) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain("PCIE1");
  await page.locator("#editor-close").click();
  await page.locator("#clear").click();
  await expect(page.locator('[data-socket="PCIE1"]')).not.toContainText("New card");

  await page.locator('[data-edit="local/new-rig.toml"]').click();

  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
});

test("an edit to the rig open in the editor applies it", async ({ page }) => {
  await cardAndRig(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type('\nPCIE1 = "local/new-card.toml"');

  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
});

test("dragging a part onto a socket writes it into the rig open in the editor", async ({ page }) => {
  await cardAndRig(page);

  await page.locator('[data-part="local/new-card.toml"]').dragTo(page.locator('[data-socket="PCIE1"]'));

  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("given text typed a moment ago, when a part is dragged onto a socket, then the part is placed and the text typed is kept", async ({
  page,
}) => {
  await cardAndRig(page);
  const socket = page.locator('[data-socket="PCIE1"]');
  const typed = await typeComment(page);

  await page.locator('[data-part="local/new-card.toml"]').hover();
  await page.mouse.down();
  await socket.hover();
  await page.waitForTimeout(600);
  await socket.hover();
  await page.mouse.up();

  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  expect(await editorText(page)).toContain(typed);
});

test("given a card just rewritten in the editor as an M.2 module, when it is dragged onto a PCIe slot, then it is not placed", async ({
  page,
}) => {
  await cardAndRig(page);
  const socket = page.locator('[data-socket="PCIE1"]');
  const part = page.locator('[data-part="local/new-card.toml"]');
  await page.locator('[data-edit="local/new-card.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-card.toml");
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(M2_MODULE);

  await part.hover();
  await page.mouse.down();
  await socket.hover();
  await page.waitForTimeout(600);
  await socket.hover();
  await page.mouse.up();

  await expect(part).toContainText("Rewritten module");
  await expect(socket).not.toContainText("Rewritten module");
});

test("given a part rewritten a moment ago, when its drag ends away from every socket, then the list shows the part as rewritten", async ({
  page,
}) => {
  await cardAndRig(page);
  const part = page.locator('[data-part="local/new-card.toml"]');
  await page.locator('[data-edit="local/new-card.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-card.toml");
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(M2_MODULE);

  await part.hover();
  await page.mouse.down();
  await page.locator("#editor-path").hover();
  await page.waitForTimeout(600);
  await page.locator("#editor-path").hover();
  await page.mouse.up();

  await expect(part).toContainText("Rewritten module");
});

const M2_MODULE = `schema_version = "2.0.0"
id = "new_card"
name = "Rewritten module"
type = "m2_module"

[interface]
protocol = "pcie"
generation = 4
lanes = 4

[physical]
keys = ["M"]
form_factor = "2280"
`;

test("given a line in the open rig that the page does not take, when a part is placed, then the line is kept, the part is not placed and the page says why", async ({
  page,
}) => {
  await cardAndRig(page);
  await typeLineNotTaken(page);

  await placeCard(page);

  await expect(page.locator("#notices")).toContainText(NOT_TAKEN);
  expect(await editorText(page)).toContain(LINE_NOT_TAKEN);
  await expect(page.locator('[data-socket="PCIE1"]')).not.toContainText("New card");
});

test("given a line in the open rig that the page does not take, when a part is removed, then the line and the part are kept and the page says why", async ({
  page,
}) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  await typeLineNotTaken(page);

  await page.locator('[data-remove="PCIE1"]').click();

  await expect(page.locator("#notices")).toContainText(NOT_TAKEN);
  expect(await editorText(page)).toContain(LINE_NOT_TAKEN);
  expect(await editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("given a line in the open rig that the page does not take, when the rig is cleared, then the line and the part are kept and the page says why", async ({
  page,
}) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  await typeLineNotTaken(page);

  await page.locator("#clear").click();

  await expect(page.locator("#notices")).toContainText(NOT_TAKEN);
  expect(await editorText(page)).toContain(LINE_NOT_TAKEN);
  expect(await editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("given a line in the open rig that the page does not take, when another board is chosen, then the line and the board are kept and the page says why", async ({
  page,
}) => {
  await cardAndRig(page);
  const board = await page.locator(".board-item.selected[data-board]").getAttribute("data-board");
  await typeLineNotTaken(page);

  await page.locator(".board-item[data-board]:not(.selected)").first().click();

  await expect(page.locator("#notices")).toContainText(NOT_TAKEN);
  expect(await editorText(page)).toContain(LINE_NOT_TAKEN);
  expect(await editorText(page)).toContain(`board = "${board}"`);
});

test("given the page has said a change was not applied, when the editor is closed, then the page no longer says so", async ({
  page,
}) => {
  await cardAndRig(page);
  await typeLineNotTaken(page);
  await placeCard(page);
  await expect(page.locator("#notices")).toContainText(NOT_TAKEN);

  await page.locator("#editor-close").click();

  await expect(page.locator("#notices")).not.toContainText(NOT_TAKEN);
});

const NOT_TAKEN = "The change was not applied";
const LINE_NOT_TAKEN = "PCIE2 = ";

/** Types at the end of the rig in the editor a line the page does not take, and waits for the page to say so. */
async function typeLineNotTaken(page: Page): Promise<void> {
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText(`\n${LINE_NOT_TAKEN}`);
  await expect(page.locator("#editor-error")).toBeVisible();
}

/** Types a comment at the end of the text in the editor and returns it, without waiting for the page to take it. */
async function typeComment(page: Page): Promise<string> {
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n# keep me");
  return "# keep me";
}

test("given text typed a moment ago, when another file is opened, then the text typed is kept in its file", async ({
  page,
}) => {
  await cardAndRig(page);
  const typed = await typeComment(page);

  await page.locator('[data-edit="local/new-card.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-card.toml");

  await page.locator('[data-edit="local/new-rig.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-rig.toml");
  expect(await editorText(page)).toContain(typed);
});

test("given text typed a moment ago, when the editor is closed, then the text typed is kept in its file", async ({
  page,
}) => {
  await cardAndRig(page);
  const typed = await typeComment(page);

  await page.locator("#editor-close").click();
  await expect(page.locator("#editor")).toBeHidden();

  await page.locator('[data-edit="local/new-rig.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-rig.toml");
  expect(await editorText(page)).toContain(typed);
});

test("given text typed a moment ago in a placed part, when the rig is exported, then the archive holds the text typed", async ({
  page,
}) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain("PCIE1");
  await page.locator('[data-edit="local/new-card.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-card.toml");
  const typed = await typeComment(page);

  const download = page.waitForEvent("download");
  await page.locator("#export").click();
  const archive = await readFile(await (await download).path());

  expect(archive.toString("latin1")).toContain(typed);
});

const STEEL = "boards/asrock/z890_steel_legend_wifi.toml";

/** Loads into the page in one load, as the file control does, the files `before`, a board file named `mine.toml` and the files `after`. */
async function loadBoard(
  page: Page,
  before: { name: string; text: string }[] = [],
  after: { name: string; text: string }[] = [],
): Promise<void> {
  const board = await readFile(new URL(`../../data/${STEEL}`, import.meta.url), "utf8");
  await page.locator("#file").setInputFiles(
    [...before, { name: "mine.toml", text: board }, ...after].map(({ name, text }) => ({
      name,
      mimeType: "application/toml",
      buffer: Buffer.from(text),
    })),
  );
}

test("given a rig with a part placed open in the editor, when a board file is loaded, then the rig's text names that board and holds no binding", async ({
  page,
}) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain("PCIE1");

  await loadBoard(page);

  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await expect.poll(() => editorText(page)).toContain('board = "local/mine.toml"');
  expect(await editorText(page)).not.toContain("PCIE1");
});

test("given a line in the open rig that the page does not take, when a board file is loaded, then the line and the board are kept, the loaded board is listed and the page says why", async ({
  page,
}) => {
  await cardAndRig(page);
  const board = await page.locator(".board-item.selected[data-board]").getAttribute("data-board");
  await typeLineNotTaken(page);

  await loadBoard(page);

  await expect(page.locator('[data-board="local/mine.toml"]')).toBeVisible();
  expect(await editorText(page)).toContain(LINE_NOT_TAKEN);
  await expect(page.locator(`[data-board="${board}"]`)).toHaveClass(/selected/);
  expect(await editorText(page)).toContain(`board = "${board}"`);
  await expect(page.locator("#notices")).toContainText(NOT_TAKEN);
});

test("given text typed a moment ago in the open rig, when a board file is loaded, then the rig's text names that board and the text typed is kept", async ({
  page,
}) => {
  await cardAndRig(page);
  const typed = await typeComment(page);

  await loadBoard(page);

  await expect.poll(() => editorText(page)).toContain('board = "local/mine.toml"');
  expect(await editorText(page)).toContain(typed);
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
});

const OTHER_RIG = { name: "other-rig.toml", text: `schema_version = "2.0.0"\nname = "Other"\nboard = "local/mine.toml"\n\n[bindings]\n` };

test("given a rig with a part placed open in the editor, when a board file and then another rig are loaded together, then the open rig's text is unchanged", async ({
  page,
}) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  const before = await editorText(page);

  await loadBoard(page, [], [OTHER_RIG]);

  await expect(page.locator('[data-rig="local/other-rig.toml"]')).toBeVisible();
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  expect(await editorText(page)).toBe(before);
});

test("given a line in the open rig that the page does not take, when a board file and a rig on that board are loaded together, then the line is kept and the page does not say the change was not applied", async ({
  page,
}) => {
  await cardAndRig(page);
  await typeLineNotTaken(page);

  await loadBoard(page, [], [OTHER_RIG]);

  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  expect(await editorText(page)).toContain(LINE_NOT_TAKEN);
  await expect(page.locator("#notices")).not.toContainText(NOT_TAKEN);
});

test("given a rig on a loaded board with a part placed open in the editor, when the board's file is loaded again, then the part stays in its socket and in the rig's text", async ({
  page,
}) => {
  await loadBoard(page);
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');

  await loadBoard(page, [{ name: "extra.toml", text: "not = [toml" }]);

  await expect(page.locator("#notices .notice")).toHaveCount(1);
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
  expect(await editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("given an open rig that names a board not yet loaded and holds a part, when that board's file is loaded, then the board is chosen and the part is in its socket and in the rig's text", async ({
  page,
}) => {
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  const rig = `schema_version = "2.0.0"\nname = "Early"\nboard = "local/mine.toml"\n\n[bindings]\nPCIE1 = "local/new-card.toml"\n`;
  await page.locator("#file").setInputFiles({ name: "early.toml", mimeType: "application/toml", buffer: Buffer.from(rig) });
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await loadBoard(page);

  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
  expect(await editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("given a rig with a part placed open in the editor, when another rig and then a board file are loaded together, then the open rig's text is unchanged", async ({
  page,
}) => {
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  const before = await editorText(page);
  const other = `schema_version = "2.0.0"\nname = "Other"\nboard = "${STEEL}"\n\n[bindings]\n`;

  await loadBoard(page, [{ name: "other-rig.toml", text: other }]);

  await expect(page.locator('[data-rig="local/other-rig.toml"]')).toBeVisible();
  await expect(page.locator('[data-board="local/mine.toml"]')).toBeVisible();
  expect(await editorText(page)).toBe(before);
});

test("given a card, when a rig that places it and the board the rig names are loaded together, then the card is in its socket", async ({
  page,
}) => {
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  const rig = `schema_version = "2.0.0"\nname = "Together"\nboard = "local/mine.toml"\n\n[bindings]\nPCIE1 = "local/new-card.toml"\n`;

  await loadBoard(page, [{ name: "together.toml", text: rig }]);

  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
});

test("given text typed a moment ago in a loaded file, when a file of its name is loaded, then the editor holds the loaded file", async ({
  page,
}) => {
  const board = await readFile(new URL(`../../data/${STEEL}`, import.meta.url), "utf8");
  await loadBoard(page);
  await page.locator('[data-edit="local/mine.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/mine.toml");
  const typed = await typeComment(page);
  const revised = board.replace('model = "Z890 Steel Legend WiFi"', 'model = "Revised"');

  await page.locator("#file").setInputFiles({ name: "mine.toml", mimeType: "application/toml", buffer: Buffer.from(revised) });

  await expect.poll(() => editorText(page)).toContain('model = "Revised"');
  expect(await editorText(page)).not.toContain(typed);
  await expect(page.locator('[data-board="local/mine.toml"]')).toContainText("Revised");
});

test("given an open rig on a loaded board and another rig loaded after it, when the open rig's board is loaded again, then the open rig is applied and its text keeps the part", async ({
  page,
}) => {
  await loadBoard(page);
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  const other = `schema_version = "2.0.0"\nname = "Other"\nboard = "${STEEL}"\n\n[bindings]\n`;
  await page.locator("#file").setInputFiles({ name: "other-rig.toml", mimeType: "application/toml", buffer: Buffer.from(other) });
  await expect(page.locator('[data-board="local/mine.toml"]')).not.toHaveClass(/selected/);

  await loadBoard(page, [{ name: "extra.toml", text: "not = [toml" }]);

  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("New card");
  expect(await editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

const SECOND = { name: "second.toml", text: "" };

test("given a rig on a loaded board with a part placed open in the editor, when that board's file and another board are loaded together, then the other board is chosen and written into the rig", async ({
  page,
}) => {
  const second = { ...SECOND, text: await readFile(new URL(`../../data/${STEEL}`, import.meta.url), "utf8") };
  await loadBoard(page);
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await cardAndRig(page);
  await placeCard(page);
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');

  await loadBoard(page, [], [second]);

  await expect(page.locator('[data-board="local/second.toml"]')).toHaveClass(/selected/);
  await expect.poll(() => editorText(page)).toContain('board = "local/second.toml"');
  expect(await editorText(page)).not.toContain("PCIE1");
});

test("given an open rig on a loaded board and another rig loaded after it, when a file of that board's name that cannot be read and another board are loaded together, then the other board is chosen", async ({
  page,
}) => {
  const second = { ...SECOND, text: await readFile(new URL(`../../data/${STEEL}`, import.meta.url), "utf8") };
  await loadBoard(page);
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await cardAndRig(page);
  const other = `schema_version = "2.0.0"\nname = "Other"\nboard = "${STEEL}"\n\n[bindings]\n`;
  await page.locator("#file").setInputFiles({ name: "other-rig.toml", mimeType: "application/toml", buffer: Buffer.from(other) });
  await expect(page.locator('[data-board="local/mine.toml"]')).not.toHaveClass(/selected/);

  await page.locator("#file").setInputFiles(
    [{ name: "mine.toml", text: "not = [toml" }, second].map(({ name, text }) => ({ name, mimeType: "application/toml", buffer: Buffer.from(text) })),
  );

  await expect(page.locator('[data-board="local/second.toml"]')).toHaveClass(/selected/);
  await expect.poll(() => editorText(page)).toContain('board = "local/second.toml"');
});
