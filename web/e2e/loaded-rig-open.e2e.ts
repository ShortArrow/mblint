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

/** Answers the page's questions to GitHub as the public repository `acme/rigs`, holding one rig and `more` on `main`. */
async function serveRepository(
  page: Page,
  release: Promise<void> = Promise.resolve(),
  more: Record<string, string> = {},
): Promise<void> {
  const held = { "rigs/b.toml": rig("B", ""), ...more };
  await page.route("https://api.github.com/repos/acme/rigs", (route) => route.fulfill({ json: { default_branch: "main" } }));
  await page.route("https://api.github.com/repos/acme/rigs/git/trees/main?recursive=1", async (route) => {
    await release;
    await route.fulfill({
      json: { truncated: false, tree: Object.entries(held).map(([path, text]) => ({ path, type: "blob", size: text.length })) },
    });
  });
  for (const [path, text] of Object.entries(held)) {
    await page.route(`https://raw.githubusercontent.com/acme/rigs/main/${path}`, (route) => route.fulfill({ body: text }));
  }
}

test("given a rig open in the editor, when another rig's file is loaded and a part is placed, then the editor shows the loaded rig, the page says so, and the first rig's text is as it was", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "late-card.toml", CARD);
  await load(page, "a.toml", rig("A", 'PCIE2 = "local/late-card.toml"\n'));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");

  await load(page, "b.toml", rig("B", ""));

  await expect(page.locator("#editor-path")).toHaveText("local/b.toml");
  await expect(page.locator("#notices")).toContainText("local/b.toml was applied and is open in the editor in place of local/a.toml.");
  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
  await expect(page.locator('[data-socket="PCIE2"]')).not.toContainText("Late card");
  await page.locator('[data-part="local/late-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();
  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/late-card\.toml"$/m);

  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toMatch(/^PCIE2 = "local\/late-card\.toml"$/m);
  expect(await editorText(page)).not.toMatch(/^PCIE1 = /m);
});

test("given an open rig that holds text the page did not take, when another rig's file is loaded, then the editor keeps the open rig and its text", async ({
  page,
}) => {
  await openRigA(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\nPCIE3 = ");

  await load(page, "c.toml", rig("C", ""));

  await expect(page.locator('[data-rig="local/c.toml"]')).toBeVisible();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  expect(await editorText(page)).toContain("PCIE3 = ");
  await expect(page.locator("#notices")).not.toContainText("is open in the editor");
});

test("given a rig open in the editor, when a GitHub folder holding one rig is loaded, then the editor shows that rig and the page says so", async ({
  page,
}) => {
  await serveRepository(page);
  await openRigA(page);

  await page.locator("#github-open").click();
  await page.locator("#github-address").fill("https://github.com/acme/rigs");
  await page.locator("#github-load").click();

  await expect(page.locator("#editor-path")).toHaveText("github/acme/rigs/rigs/b.toml");
  await expect(page.locator("#notices")).toContainText(
    "github/acme/rigs/rigs/b.toml was applied and is open in the editor in place of local/a.toml.",
  );
  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
});

test("given a rig opened in the editor while the folder the address names is loading, when the address's rig is applied, then the editor shows that rig and the page says so", async ({
  page,
}) => {
  let release = (): void => {};
  await serveRepository(page, new Promise((resolve) => (release = resolve)));
  await page.goto("/?github=acme/rigs&rig=rigs/b.toml");
  await load(page, "a.toml", rig("A", ""));
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect(page.locator("#editor .cm-content")).toContainText('name = "A"');

  release();

  await expect(page.locator("#editor-path")).toHaveText("github/acme/rigs/rigs/b.toml");
  await expect(page.locator("#notices")).toContainText(
    "github/acme/rigs/rigs/b.toml was applied and is open in the editor in place of local/a.toml.",
  );
  await expect(page.locator("#editor .cm-content")).toContainText('name = "B"');
});

test("given an edit to the open rig still waiting, when a GitHub folder holding one rig and a file the page cannot read finishes loading, then the first rig's file holds the edit and the page names the file it cannot read", async ({
  page,
}) => {
  let release = (): void => {};
  await serveRepository(page, new Promise((resolve) => (release = resolve)), { "parts/bad.toml": "name = " });
  await openRigA(page);
  await page.locator("#github-open").click();
  await page.locator("#github-address").fill("https://github.com/acme/rigs");
  await page.locator("#github-load").click();
  await page.locator("#github-close").click();
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n# keep me");

  release();

  await expect(page.locator("#editor-path")).toHaveText("github/acme/rigs/rigs/b.toml");
  await expect(page.locator("#notices")).toContainText("parts/bad.toml");
  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toContain("# keep me");
});

test("given an edit to the open rig still waiting, when a new rig is made, then the first rig's file holds the edit", async ({ page }) => {
  await openRigA(page);
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n# keep me");

  await page.locator("#new-rig").click();
  await expect(page.locator("#editor-path")).not.toHaveText("local/a.toml");

  await page.locator('[data-edit="local/a.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/a.toml");
  await expect.poll(() => editorText(page)).toContain("# keep me");
});
