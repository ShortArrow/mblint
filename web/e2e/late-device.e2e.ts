import { readFile } from "node:fs/promises";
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

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/late-card\.toml"$/m);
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
  await expect(page.locator("#notices")).toContainText("early.toml applied again: late-card.toml was loaded");
  expect(await editorText(page)).toContain('PCIE2 = "local/late-card.toml"');
});

/** Opens in the editor a rig on the Steel Legend board whose `PCIE2` names `local/late-card.toml`, a file not loaded. */
async function openEarlyRig(page: Page): Promise<void> {
  const board = "boards/asrock/z890_steel_legend_wifi.toml";
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${board}"]`).click();
  await load(page, "early.toml", `schema_version = "2.0.0"\nname = "Early"\nboard = "${board}"\n\n[bindings]\nPCIE2 = "local/late-card.toml"\n`);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");
}

test("given an open rig that names a device not yet loaded, when a file of that name that cannot be read is loaded, then the bracket stays and the page gives the reason", async ({
  page,
}) => {
  await openEarlyRig(page);

  await load(page, "late-card.toml", "not = [toml");

  await expect(page.locator("#notices")).toContainText(/late-card\.toml: \S/);
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
});

/** From docs/spec/web.md, The rig: a path a rig names "is taken from the loaded file whose name is the path's last segment, whenever that file was loaded". */
test("given an open rig that names a device not yet loaded and a line the page does not take, when the device's file is loaded, then the device is in its socket and the line is kept", async ({
  page,
}) => {
  await openEarlyRig(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\nPCIE3 = ");
  await expect(page.locator("#editor-error")).toBeVisible();

  await load(page, "late-card.toml", CARD);

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  expect(await editorText(page)).toContain("PCIE3 = ");
  await expect(page.locator("#notices")).not.toContainText("The change was not applied");
});

test("given an open rig that names a device whose file was loaded and could not be read, when a file of that name that can be read is loaded, then the device is in the socket the rig names", async ({
  page,
}) => {
  await openEarlyRig(page);
  await load(page, "late-card.toml", "not = [toml");
  await expect(page.locator("#notices")).toContainText(/late-card\.toml: \S/);

  await load(page, "late-card.toml", CARD);

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
});

test("given an open rig that names two devices not yet loaded, when an unreadable file of one name and then the other device's file are loaded, then the bracket stays and the readable device is in its socket", async ({
  page,
}) => {
  const board = "boards/asrock/z890_steel_legend_wifi.toml";
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${board}"]`).click();
  await load(page, "pair.toml", `schema_version = "2.0.0"\nname = "Pair"\nboard = "${board}"\n\n[bindings]\nPCIE1 = "local/first-card.toml"\nPCIE2 = "local/late-card.toml"\n`);
  await page.locator('[data-edit="local/pair.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/pair.toml");
  await load(page, "late-card.toml", "not = [toml");
  await expect(page.locator("#notices")).toContainText(/late-card\.toml: \S/);

  await load(page, "first-card.toml", CARD);

  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("Late card");
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/late-card\.toml"$/m);
});

test("given an open rig that names a device not yet loaded and a part chosen to place, when the device's file is loaded and a socket is clicked, then the chosen part is in that socket", async ({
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
  await page.locator('[data-part="local/new-card.toml"]').click();

  await load(page, "late-card.toml", CARD);
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
});

test("given an open rig that names a device not yet loaded, when the device's file is loaded together with the file of the chosen board, then the rig is not applied again", async ({
  page,
}) => {
  const board = await readFile(new URL("../../data/boards/asrock/z890_steel_legend_wifi.toml", import.meta.url), "utf8");
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "mine.toml", board);
  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await load(page, "early.toml", `schema_version = "2.0.0"\nname = "Early"\nboard = "local/mine.toml"\n\n[bindings]\nPCIE2 = "local/late-card.toml"\n`);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await page.locator("#file").setInputFiles([
    { name: "mine.toml", mimeType: "application/toml", buffer: Buffer.from(board) },
    { name: "late-card.toml", mimeType: "application/toml", buffer: Buffer.from(CARD) },
  ]);

  await expect(page.locator('[data-part="local/late-card.toml"]')).toBeVisible();
  await expect(page.locator("#notices")).not.toContainText("applied again");
  await expect(page.locator('[data-socket="PCIE2"]')).not.toContainText("Late card");
});

/**
 * Opens the page at an address naming the folder `acme/rigs` and the rig at `rig` in it, and opens in the editor, before
 * the folder arrives, a rig that names a device of that folder. Returns what lets the folder arrive.
 */
async function openEarlyRigBeforeFolder(page: Page, rig: string): Promise<() => void> {
  const text = (name: string, bindings: string) =>
    `schema_version = "2.0.0"\nname = "${name}"\nboard = "boards/asrock/z890_steel_legend_wifi.toml"\n\n[bindings]\n${bindings}`;
  const held: Record<string, string> = { "devices/late-card.toml": CARD, "rigs/a.toml": text("A", ""), "rigs/b.toml": text("B", "") };
  let release = (): void => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("https://api.github.com/repos/acme/rigs", (route) => route.fulfill({ json: { default_branch: "main" } }));
  await page.route("https://api.github.com/repos/acme/rigs/git/trees/main?recursive=1", async (route) => {
    await released;
    await route.fulfill({
      json: { truncated: false, tree: Object.entries(held).map(([path, file]) => ({ path, type: "blob", size: file.length })) },
    });
  });
  for (const [path, file] of Object.entries(held)) {
    await page.route(`https://raw.githubusercontent.com/acme/rigs/main/${path}`, (route) => route.fulfill({ body: file }));
  }
  await page.goto(`/?github=acme/rigs&rig=${rig}`);
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "early.toml", text("Early", 'PCIE2 = "github/acme/rigs/devices/late-card.toml"\n'));
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");
  return release;
}

test("given an open rig that names a device of the folder the address is loading, when the address's rig is applied, then the page does not say the open rig was applied again", async ({
  page,
}) => {
  const release = await openEarlyRigBeforeFolder(page, "rigs/b.toml");

  release();

  await expect(page.locator("#editor-path")).toHaveText("github/acme/rigs/rigs/b.toml");
  await expect(page.locator("#notices")).toContainText("in place of local/early.toml");
  await expect(page.locator("#notices")).not.toContainText("applied again");
});

test("given an open rig that names a device of the folder the address is loading, when the address names no rig of that folder, then the device is in the socket the open rig names", async ({
  page,
}) => {
  const release = await openEarlyRigBeforeFolder(page, "rigs/none.toml");

  release();

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  await expect(page.locator("#notices")).toContainText("early.toml applied again: late-card.toml was loaded");
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");
});

test("given an open rig with a line the page does not take and another rig applied by a load, when a device the open rig names is loaded, then the other rig stays the rig being built until the line is taken", async ({
  page,
}) => {
  await openEarlyRig(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.insertText("PCIE3 = ");
  await expect(page.locator("#editor-error")).toBeVisible();
  const other = 'schema_version = "2.0.0"\nname = "Other"\nboard = "boards/gigabyte/z890_aero_g.toml"\n\n[bindings]\n';
  await load(page, "other.toml", other);
  await expect(page.locator('[data-rig="local/other.toml"]')).toHaveClass(/selected/);

  await load(page, "late-card.toml", CARD);

  await expect(page.locator('[data-part="local/late-card.toml"]')).toBeVisible();
  await expect(page.locator('[data-rig="local/other.toml"]')).toHaveClass(/selected/);
  await expect(page.locator("#notices")).not.toContainText("applied again");

  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  for (const _ of "PCIE3 = ") await page.keyboard.press("Backspace");
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
});
