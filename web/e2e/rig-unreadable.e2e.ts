import { expect, type Page, test } from "@playwright/test";

const BOARD = "boards/asrock/z890_steel_legend_wifi.toml";
const RIG = `schema_version = "2.0.0"\nname = "Early"\nboard = "${BOARD}"\n\n[bindings]\nPCIE2 = "local/broken.toml"\n`;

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

/** Opens the page on the Steel Legend board with `broken.toml` loaded, a file the page cannot read. */
async function withUnreadableFile(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await load(page, "broken.toml", "not = [toml");
  await expect(page.locator("#notices")).toContainText(/broken\.toml: \S/);
}

test("given a loaded file that cannot be read, when a rig that names it is loaded, then the bracket stays and the page says which socket is left empty for a file that cannot be read", async ({
  page,
}) => {
  await withUnreadableFile(page);

  await load(page, "early.toml", RIG);

  await expect(page.locator('[data-rig="local/early.toml"]')).toBeVisible();
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
  await expect(page.locator("#notices")).toContainText("PCIE2 is left empty: local/broken.toml cannot be read");
});

test("given an open rig that names a loaded file that cannot be read, when a part is placed, then the rig's text keeps the line that names the file", async ({
  page,
}) => {
  await withUnreadableFile(page);
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "early.toml", RIG);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/broken\.toml"$/m);
  await expect(page.locator("#notices")).toContainText("PCIE2 is left empty: local/broken.toml cannot be read");
});

test("given an open rig that names a loaded file that cannot be read, when a file of that name that can be read is loaded and another part is placed, then the device is in its socket and the rig's text keeps its line", async ({
  page,
}) => {
  await withUnreadableFile(page);
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "early.toml", RIG);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await load(page, "broken.toml", CARD);
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/broken\.toml"$/m);
  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
});

const FOLDER_RIG = `schema_version = "2.0.0"\nname = "Folder"\nboard = "${BOARD}"\n\n[bindings]\nPCIE2 = "devices/gpu.toml"\n`;

/** Answers the page's questions to GitHub as the public repository `acme/rigs`, holding `held` on `main`. */
async function serveRepository(page: Page, held: Record<string, string>): Promise<void> {
  await page.route("https://api.github.com/repos/acme/rigs", (route) => route.fulfill({ json: { default_branch: "main" } }));
  await page.route("https://api.github.com/repos/acme/rigs/git/trees/main?recursive=1", (route) =>
    route.fulfill({
      json: { truncated: false, tree: Object.entries(held).map(([path, text]) => ({ path, type: "blob", size: text.length })) },
    }),
  );
  for (const [path, text] of Object.entries(held)) {
    await page.route(`https://raw.githubusercontent.com/acme/rigs/main/${path}`, (route) => route.fulfill({ body: text }));
  }
}

/** Loads the folder `acme/rigs` with the page's control. */
async function loadFolder(page: Page): Promise<void> {
  await page.locator("#github-open").click();
  await page.locator("#github-address").fill("https://github.com/acme/rigs");
  await page.locator("#github-load").click();
}

test("given a folder whose rig names a file of the folder that cannot be read, and a loaded file of that name, when the rig is applied, then the loaded file is not installed in its place and the page says which socket is left empty for a file that cannot be read", async ({
  page,
}) => {
  await serveRepository(page, { "devices/gpu.toml": "not = [toml", "rigs/folder.toml": FOLDER_RIG });
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await load(page, "gpu.toml", CARD);

  await loadFolder(page);

  await expect(page.locator("#notices")).toContainText("PCIE2 is left empty: github/acme/rigs/devices/gpu.toml cannot be read");
  await expect(page.locator('[data-socket="PCIE2"]')).toBeVisible();
  await expect(page.locator('[data-socket="PCIE2"]')).not.toContainText("Late card");
});

test("given an open rig of a folder that names a file of the folder that cannot be read, and a loaded file of that name, when a part is placed, then the rig's text keeps the line that names the file", async ({
  page,
}) => {
  await serveRepository(page, { "devices/gpu.toml": "not = [toml", "rigs/folder.toml": FOLDER_RIG });
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await loadFolder(page);
  await expect(page.locator("#notices")).toContainText("PCIE2 is left empty: github/acme/rigs/devices/gpu.toml cannot be read");
  await page.locator('[data-edit="github/acme/rigs/rigs/folder.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("github/acme/rigs/rigs/folder.toml");
  await load(page, "gpu.toml", CARD);
  await expect(page.locator('[data-part="local/gpu.toml"]')).toBeVisible();

  await page.locator('[data-part="local/gpu.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/gpu\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "devices\/gpu\.toml"$/m);
});

test("given an open rig that names a file of a folder that cannot be read, when the folder is loaded again with that file readable, then the device is in the socket the rig names", async ({
  page,
}) => {
  const others = { "rigs/a.toml": FOLDER_RIG.replace("Folder", "A"), "rigs/b.toml": FOLDER_RIG.replace("Folder", "B") };
  await serveRepository(page, { "devices/gpu.toml": "not = [toml", ...others });
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await loadFolder(page);
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]')).toBeVisible();
  await load(page, "early.toml", RIG.replace("local/broken.toml", "github/acme/rigs/devices/gpu.toml"));
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");
  await page.unrouteAll();
  await serveRepository(page, { "devices/gpu.toml": CARD, ...others });

  await loadFolder(page);

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
});

test("given an open rig whose binding is under a name every object has, when a part is placed, then the rig's text keeps that line", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "gpu.toml", CARD);
  await load(page, "early.toml", RIG.replace('PCIE2 = "local/broken.toml"', 'constructor = "local/gpu.toml"'));
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^constructor = "local\/gpu\.toml"$/m);
});

test("given an open rig that names a file not yet loaded, when a file of that name that cannot be read is loaded and a part is placed, then the page says which socket is left empty for a file that cannot be read and the rig's text keeps its line", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await page.locator(".new-menu > summary").click();
  await page.locator('[data-new="card"]').click();
  await load(page, "early.toml", RIG);
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await load(page, "broken.toml", "not = [toml");
  await expect(page.locator("#notices")).toContainText("PCIE2 is left empty: local/broken.toml cannot be read");
  await page.locator('[data-part="local/new-card.toml"]').click();
  await page.locator('[data-socket="PCIE1"]').click();

  await expect.poll(() => editorText(page)).toMatch(/^PCIE1 = "local\/new-card\.toml"$/m);
  expect(await editorText(page)).toMatch(/^PCIE2 = "local\/broken\.toml"$/m);
  await expect(page.locator("#notices")).toContainText("PCIE2 is left empty: local/broken.toml cannot be read");
});

test("given an open rig that names a file of a folder not yet loaded, when the folder is loaded, then the device is in the socket the rig names and the page says the rig was applied again", async ({
  page,
}) => {
  const others = { "rigs/a.toml": FOLDER_RIG.replace("Folder", "A"), "rigs/b.toml": FOLDER_RIG.replace("Folder", "B") };
  await serveRepository(page, { "devices/gpu.toml": CARD, ...others });
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await load(page, "early.toml", RIG.replace("local/broken.toml", "github/acme/rigs/devices/gpu.toml"));
  await page.locator('[data-edit="local/early.toml"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/early.toml");

  await loadFolder(page);

  await expect(page.locator('[data-socket="PCIE2"]')).toContainText("Late card");
  await expect(page.locator("#notices")).toContainText("early.toml applied again: gpu.toml was loaded");
});
