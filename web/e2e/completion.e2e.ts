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

test("given the user has typed a listed value with its closing quote, when the user presses Enter, then the editor starts a new line and keeps the value", async ({ page }) => {
  await type(page, "board", '[nodes.PCIE1]\ntype = "socket"\ncategory = ', '"pcie_slot"');
  await page.waitForTimeout(400);

  await page.keyboard.press("Enter");

  await expect(page.locator("#editor .cm-line").nth(2)).toHaveText('category = "pcie_slot"');
  await expect(page.locator("#editor .cm-line")).toHaveCount(4);
});

test("given a listed value stands in quotes, when the user types inside them and chooses an offered value, then that value replaces the whole of the one there", async ({ page }) => {
  await type(page, "board", '[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"', "");
  for (let i = 0; i < '"pcie_slot"'.length - 1; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("m2");

  await expect(offer(page, '"m2_slot"')).toBeVisible();
  await offer(page, '"m2_slot"').click();

  await expect(lastLine(page)).toHaveText('category = "m2_slot"');
});

test("given the user has typed the whole of a flag's value, when the user presses Enter, then the editor starts a new line and keeps the value", async ({ page }) => {
  await type(page, "board", '[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"\nopen_ended = ', "true");
  await page.waitForTimeout(400);

  await page.keyboard.press("Enter");

  await expect(page.locator("#editor .cm-line").nth(3)).toHaveText("open_ended = true");
  await expect(page.locator("#editor .cm-line")).toHaveCount(5);
});

test("given a board that defines a root is open in the editor, when the user types the start of a socket's parent, then the editor offers the root and completes it", async ({ page }) => {
  await type(page, "board", '[nodes.root_cpu]\ntype = "root"\n\n[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"\nparent = ', '"root');

  await expect(offer(page, '"root_cpu"')).toBeVisible();
  await offer(page, '"root_cpu"').click();

  await expect(lastLine(page)).toHaveText('parent = "root_cpu"');
});

test("given a board is open in the editor, when the user types the start of a USB socket's parent, then the editor offers an unknown parent and completes it", async ({ page }) => {
  await type(page, "board", '[nodes.PORT]\ntype = "socket"\ncategory = "usb_c"\nparent = ', '"unk');

  await expect(offer(page, '"unknown"')).toBeVisible();
  await offer(page, '"unknown"').click();

  await expect(lastLine(page)).toHaveText('parent = "unknown"');
});

/** The text of a board with a mux, a socket under it, a socket elsewhere and one mode of the mux, up to where a line of the mode is typed. */
const MODE = [
  '[nodes.mux_a]\ntype = "mux"',
  '[nodes.PCIE1]\ntype = "socket"\nparent = "mux_a"',
  '[nodes.M2_1]\ntype = "socket"\nparent = "root_cpu"',
  '[nodes.PCIE2]\ntype = "socket"\nparent = "root_cpu"',
  "[[nodes.mux_a.modes]]\n",
].join("\n\n");

test("given a board that defines sockets is open in the editor, when the user types the start of the socket a mux's mode tests, then the editor offers the socket and completes it", async ({ page }) => {
  await type(page, "board", MODE, 'when = { socket = "M2');

  await expect(offer(page, '"M2_1"')).toBeVisible();
  await offer(page, '"M2_1"').click();

  await expect(lastLine(page)).toHaveText('when = { socket = "M2_1"');
});

test("given a board that defines sockets is open in the editor, when the user types the start of a socket a mux's mode disables, then the editor offers the socket and completes it", async ({ page }) => {
  await type(page, "board", MODE, 'disables = ["M2');

  await expect(offer(page, '"M2_1"')).toBeVisible();
  await offer(page, '"M2_1"').click();

  await expect(lastLine(page)).toHaveText('disables = ["M2_1"');
});

test("given a board with a socket under a mux and one elsewhere is open in the editor, when the user types a key of the lanes a mode allocates, then the editor offers the socket under the mux alone and completes it", async ({ page }) => {
  await type(page, "board", MODE, "allocate = { P");
  await expect(page.locator("#editor .cm-tooltip-autocomplete li")).toHaveText(["PCIE1"]);

  await offer(page, "PCIE1").click();

  await expect(lastLine(page)).toHaveText("allocate = { PCIE1");
});

const RIG = 'schema_version = "2.0.0"\nname = "r"\n';
const ON_BOARD = `${RIG}board = "boards/asrock/z890_steel_legend_wifi.toml"\n\n[bindings]\n`;

test("given a rig is open in the editor, when the user types the start of its board, then the editor offers the path of the board and completes it", async ({ page }) => {
  await type(page, "rig", RIG, 'board = "steel');

  await offer(page, '"boards/asrock/z890_steel_legend_wifi.toml"').click();

  await expect(lastLine(page)).toHaveText('board = "boards/asrock/z890_steel_legend_wifi.toml"');
});

test("given a rig is open in the editor, when the user types a word from the middle of a board's path, then the editor offers the board whose path holds the word first", async ({ page }) => {
  await type(page, "rig", RIG, "board = ");
  await expect(page.locator("#editor .cm-tooltip-autocomplete li").first()).toBeVisible();
  await page.keyboard.type('"steel');

  await expect(offer(page, '"boards/asrock/z890_steel_legend_wifi.toml"')).toBeVisible();
  await expect(page.locator("#editor .cm-tooltip-autocomplete li").first()).toHaveText('"boards/asrock/z890_steel_legend_wifi.toml"');
});

test("given the editor offers boards for a typed word, when the user deletes the word back to its quote, then the editor still offers the boards", async ({ page }) => {
  await type(page, "rig", RIG, "board = ");
  await expect(page.locator("#editor .cm-tooltip-autocomplete li").first()).toBeVisible();
  await page.keyboard.type('"steel');
  await expect(page.locator("#editor .cm-tooltip-autocomplete li").first()).toHaveText('"boards/asrock/z890_steel_legend_wifi.toml"');

  await page.keyboard.press("ControlOrMeta+Backspace");

  await expect(lastLine(page)).toHaveText('board = "');
  await page.waitForTimeout(600);
  await expect(offer(page, '"boards/gigabyte/z890_aero_g.toml"')).toBeVisible();
});

test("given a rig names a board, when the user types the start of a key in its bindings, then the editor offers the board's sockets not yet bound and completes one", async ({ page }) => {
  await type(page, "rig", `${ON_BOARD}PCIE1 = "devices/x.toml"\n`, "PCIE");

  await expect(offer(page, "PCIE3")).toBeVisible();
  await expect(offer(page, "PCIE1")).toHaveCount(0);
  await offer(page, "PCIE2").click();

  await expect(lastLine(page)).toHaveText("PCIE2");
});

test("given a card and an M.2 module are in the parts, when the user types the value of a PCIe slot in a rig, then the editor offers the card only and completes its path", async ({ page }) => {
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="m2-module"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-m2-module.toml");
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-card.toml");
  await type(page, "rig", ON_BOARD, 'PCIE1 = "');

  await expect(offer(page, '"local/new-card.toml"')).toBeVisible();
  await expect(offer(page, '"local/new-m2-module.toml"')).toHaveCount(0);
  await offer(page, '"local/new-card.toml"').click();

  await expect(lastLine(page)).toHaveText('PCIE1 = "local/new-card.toml"');
});
