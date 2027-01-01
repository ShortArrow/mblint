import { expect, type Page, test } from "@playwright/test";

/** Opens a new file of `kind` in the editor, replaces its text with `text`, and types `typed` at the end of it. */
async function type(page: Page, kind: "board" | "card" | "rig", text: string, typed: string): Promise<void> {
  if (kind === "card") await page.locator(".new-menu > summary").click();
  await page.locator(`[data-new="${kind}"]`).click();
  await expect(page.locator("#editor-path")).toHaveText(`local/new-${kind}.toml`);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await page.keyboard.type(typed);
}

/** The completion the editor offers with exactly the label `label`. */
function offer(page: Page, label: string) {
  return page.locator("#editor .cm-tooltip-autocomplete li").filter({ has: page.getByText(label, { exact: true }) });
}

/** The line of the editor's text that is being typed, which is its last. */
function lastLine(page: Page) {
  return page.locator("#editor .cm-line").last();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

test("given a board is open in the editor, when the user types the start of a key in a PCIe slot's table, then the editor offers the slot's key and completes it", async ({ page }) => {
  await type(page, "board", '[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"\n', "slot");

  await expect(offer(page, "slot_index")).toBeVisible();
  await offer(page, "slot_index").click();

  await expect(lastLine(page)).toHaveText("slot_index");
});

test("given a device is open in the editor, when the user types the start of a key in a card's physical table, then the editor offers the card's key and completes it", async ({ page }) => {
  await type(page, "card", 'type = "card"\n\n[physical]\n', "thick");

  await expect(offer(page, "thickness_slots")).toBeVisible();
  await offer(page, "thickness_slots").click();

  await expect(lastLine(page)).toHaveText("thickness_slots");
});

test("given a rig is open in the editor, when the user types the start of a key at the top of the file, then the editor offers the rig's key and completes it", async ({ page }) => {
  await type(page, "rig", 'schema_version = "2.0.0"\n', "bo");

  await expect(offer(page, "board")).toBeVisible();
  await offer(page, "board").click();

  await expect(lastLine(page)).toHaveText("board");
});

test("given a board is open in the editor, when the user types the start of a socket's category, then the editor offers the category and completes it", async ({ page }) => {
  await type(page, "board", '[nodes.PCIE1]\ntype = "socket"\ncategory = ', '"pcie');

  await expect(offer(page, '"pcie_slot"')).toBeVisible();
  await offer(page, '"pcie_slot"').click();

  await expect(lastLine(page)).toHaveText('category = "pcie_slot"');
});
