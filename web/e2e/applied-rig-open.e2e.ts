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

test("given a rig open in the editor, when another rig is applied from the rigs and a part is placed, then the first rig's text is as it was", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "late-card.toml", CARD);
  await load(page, "a.toml", rig("A", 'PCIE2 = "local/late-card.toml"\n'));
  await load(page, "b.toml", rig("B", ""));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");

  await page.locator('[data-rig="local/b.toml"]').click();
  await expect(page.locator('[data-socket="PCIE2"]')).not.toContainText("Late card");
  await page.locator('[data-part="local/late-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();
  await expect(page.locator('[data-socket="PCIE1"]')).toContainText("Late card");

  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toMatch(/^PCIE2 = "local\/late-card\.toml"$/m);
  expect(await editorText(page)).not.toMatch(/^PCIE1 = /m);
});
