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
  await expect(page.locator("#notices")).toContainText("early.toml names late-card.toml: placed in PCIE2");
  expect(await editorText(page)).toContain('PCIE2 = "local/late-card.toml"');
});

/** Opens in the editor a rig on the Steel Legend board whose `PCIE2` names `device`, and which holds the lines `more` too. */
async function openEarlyRig(page: Page, device = "local/late-card.toml", more = ""): Promise<void> {
  const board = "boards/asrock/z890_steel_legend_wifi.toml";
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${board}"]`).click();
  await load(page, "early.toml", `schema_version = "2.0.0"\nname = "Early"\nboard = "${board}"\n\n[bindings]\nPCIE2 = "${device}"\n${more}`);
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

test("given an open rig that names a device by the name the page keeps for the rig being built, when a file of that name is loaded, then the bracket stays as it does without a rig open", async ({
  page,
}) => {
  await openEarlyRig(page, "local/rig.toml");

  await load(page, "rig.toml", CARD);

  await expect(page.locator('[data-part="local/rig.toml"]')).toBeVisible();
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
  await expect(page.locator("#notices")).toContainText("early.toml names rig.toml: not placed, the board cannot be laid out with it");
});

test("given an open rig that names a device not yet loaded and another rig applied since that holds a part in that socket, when the device's file is loaded, then the part in the socket stays", async ({
  page,
}) => {
  await openEarlyRig(page);
  await load(page, "held-card.toml", CARD.replace("Late card", "Held card").replace("late_card", "held_card"));
  await load(page, "other.toml", `schema_version = "2.0.0"\nname = "Other"\nboard = "boards/asrock/z890_steel_legend_wifi.toml"\n\n[bindings]\nPCIE2 = "local/held-card.toml"\n`);
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Held card");
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await load(page, "late-card.toml", CARD);

  await expect(page.locator('[data-part="local/late-card.toml"]')).toBeVisible();
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Held card");
  await expect(page.locator("#notices")).toContainText("early.toml names late-card.toml: not placed, PCIE2 holds another part");
});

test("given an open rig that names a device whose file name the page cannot lay out, when a file of that name is loaded, then the bracket stays as it does without a rig open", async ({
  page,
}) => {
  await openEarlyRig(page, "local/late:card.toml");

  await load(page, "late:card.toml", CARD);

  await expect(page.locator('[data-part="local/late:card.toml"]')).toBeVisible();
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
  await expect(page.locator("#notices")).toContainText("early.toml names late:card.toml: not placed, the board cannot be laid out with it");
});

test("given an open rig that names a device not yet loaded in a socket the board does not have, when the device's file is loaded, then the page says the board has no such socket", async ({
  page,
}) => {
  await openEarlyRig(page, "local/held-card.toml", 'PCIE9 = "local/late-card.toml"\n');

  await load(page, "late-card.toml", CARD);

  await expect(page.locator("#notices")).toContainText("early.toml names late-card.toml: not placed, the board has no socket PCIE9");
  await expect(page.locator("#notices")).not.toContainText("placed in PCIE9");
});

test("given an unreadable file and an open rig that names it and a device not yet loaded, when the device's file is loaded, then the page does not blame the device", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "broken.toml", "not = [toml");
  await openEarlyRig(page, "local/late-card.toml", 'PCIE1 = "local/broken.toml"\n');

  await load(page, "late-card.toml", CARD);

  await expect(page.locator("#notices")).toContainText("early.toml names late-card.toml: not placed, the board cannot be laid out as it stands");
});

test("given an unreadable file and an open rig that names it, when a file of that name that can be read is loaded, then the page says where the device was placed", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "late-card.toml", "not = [toml");
  await openEarlyRig(page);

  await load(page, "late-card.toml", CARD);

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  await expect(page.locator("#notices")).toContainText("early.toml names late-card.toml: placed in PCIE2");
});
