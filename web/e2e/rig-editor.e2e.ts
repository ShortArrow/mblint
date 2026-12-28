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
  const part = await centre(page, '[data-part="local/new-card.toml"]');
  const socket = await centre(page, '[data-socket="PCIE1"]');
  const typed = await typeComment(page);

  await page.mouse.move(part.x, part.y);
  await page.mouse.down();
  await page.mouse.move(part.x + 12, part.y + 12, { steps: 3 });
  await page.waitForTimeout(600);
  await page.mouse.move(socket.x, socket.y, { steps: 8 });
  await page.mouse.up();

  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
  expect(await editorText(page)).toContain(typed);
});

test("probe: no typing, wait", async ({ page }) => {
  await cardAndRig(page);
  const part = await centre(page, '[data-part="local/new-card.toml"]');
  const socket = await centre(page, '[data-socket="PCIE1"]');
  
  await page.mouse.move(part.x, part.y);
  await page.mouse.down();
  await page.mouse.move(part.x + 12, part.y + 12, { steps: 3 });
  await page.waitForTimeout(600);
  await page.mouse.move(socket.x, socket.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("probe: no typing, no wait", async ({ page }) => {
  await cardAndRig(page);
  const part = await centre(page, '[data-part="local/new-card.toml"]');
  const socket = await centre(page, '[data-socket="PCIE1"]');
  
  await page.mouse.move(part.x, part.y);
  await page.mouse.down();
  await page.mouse.move(part.x + 12, part.y + 12, { steps: 3 });
  
  await page.mouse.move(socket.x, socket.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

test("probe: typing, no wait", async ({ page }) => {
  await cardAndRig(page);
  const part = await centre(page, '[data-part="local/new-card.toml"]');
  const socket = await centre(page, '[data-socket="PCIE1"]');
  await typeComment(page);
  await page.mouse.move(part.x, part.y);
  await page.mouse.down();
  await page.mouse.move(part.x + 12, part.y + 12, { steps: 3 });
  
  await page.mouse.move(socket.x, socket.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => editorText(page)).toContain('PCIE1 = "local/new-card.toml"');
});

/** Returns the middle of the element a selector names, in the page's coordinates. */
async function centre(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const box = (await page.locator(selector).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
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
