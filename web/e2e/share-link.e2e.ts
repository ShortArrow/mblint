import { readFile } from "node:fs/promises";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { TEMPLATES } from "../src/templates";

const TAICHI = "boards/asrock/x870_taichi_creator.toml";
const STEEL = "boards/asrock/z890_steel_legend_wifi.toml";
const AERO = "boards/gigabyte/z890_aero_g.toml";
const RIGS = { "rigs/a.toml": rig("a", TAICHI), "rigs/b.toml": rig("b", STEEL) };

/** Rigs on boards other than the one the page opens with, so that a rig marked as applied is one that was. */
const OTHER_RIGS = { "rigs/a.toml": rig("a", AERO), "rigs/b.toml": rig("b", STEEL) };

/** A rig named `name` on the carried board at `board`, with nothing installed. */
function rig(name: string, board: string): string {
  return `schema_version = "2.0.0"\nname = "${name}"\nboard = "${board}"\n\n[bindings]\n`;
}

/** Answers the page's questions to GitHub as the public repository `name`, holding `held` on `main`. */
async function serveRepository(page: Page, held: Record<string, string> = RIGS, name = "acme/rigs"): Promise<void> {
  await page.route(`https://api.github.com/repos/${name}`, (route) => route.fulfill({ json: { default_branch: "main" } }));
  await page.route(`https://api.github.com/repos/${name}/git/trees/main?recursive=1`, (route) =>
    route.fulfill({
      json: { truncated: false, tree: Object.entries(held).map(([path, text]) => ({ path, type: "blob", size: text.length })) },
    }),
  );
  for (const [path, text] of Object.entries(held)) {
    await page.route(`https://raw.githubusercontent.com/${name}/main/${path}`, (route) => route.fulfill({ body: text }));
  }
}

/** The query of the page's address, decoded. */
function query(page: Page): Record<string, string> {
  return Object.fromEntries(new URL(page.url()).searchParams);
}

/** Loads the repository `name` by the control, and waits until the rig at `path` in it is listed. */
async function loadByControl(page: Page, name: string, path: string): Promise<void> {
  await page.locator("#github-open").click();
  await page.locator("#github-address").fill(`https://github.com/${name}`);
  await page.locator("#github-load").click();
  await expect(page.locator(`[data-rig="github/${name}/${path}"]`)).toBeVisible();
}

/** The page as another person sees it who opens `address` in a browser of their own. */
async function openElsewhere(browser: Browser, address: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await serveRepository(page, OTHER_RIGS);
  await page.goto(address);
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]')).toBeVisible();
  return page;
}

test.beforeEach(async ({ page }) => {
  await serveRepository(page);
});

test("an address naming a folder and one of its rigs loads the folder and applies that rig", async ({ page }) => {
  await page.goto("/?github=acme/rigs&rig=rigs/b.toml");

  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);
  await expect(page.locator(`[data-board="${STEEL}"]`)).toHaveClass(/selected/);
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]')).not.toHaveClass(/selected/);
});

test("an address naming no rig of the folder reports the path and applies no rig", async ({ page }) => {
  await page.goto("/");
  const opened = await page.locator("[data-board].selected").getAttribute("data-board");

  await page.goto("/?github=acme/rigs&rig=rigs/c.toml");

  await expect(page.locator("#notices")).toContainText("rigs/c.toml");
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]')).toBeVisible();
  await expect(page.locator("[data-board].selected")).toHaveAttribute("data-board", opened!);
});

test("an address naming no rig of a folder holding one rig applies no rig and names none", async ({ page }) => {
  await serveRepository(page, { "rigs/b.toml": rig("b", STEEL) });
  await page.goto("/");
  const opened = await page.locator("[data-board].selected").getAttribute("data-board");
  expect(opened).not.toBe(STEEL);

  await page.goto("/?github=acme/rigs&rig=rigs/c.toml");

  await expect(page.locator("#notices")).toContainText("rigs/c.toml: the folder holds no rig at this path");
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).not.toHaveClass(/selected/);
  await expect(page.locator("[data-board].selected")).toHaveAttribute("data-board", opened!);
  expect(query(page)).toEqual({ github: "acme/rigs" });
});

test("an address naming a rig that cannot be read applies no rig, though the folder holds one other", async ({ page }) => {
  const later = rig("a", TAICHI).replace("2.0.0", "9.9.9");
  await serveRepository(page, { "rigs/a.toml": later, "rigs/b.toml": rig("b", STEEL) });
  await page.goto("/");
  const opened = await page.locator("[data-board].selected").getAttribute("data-board");
  expect(opened).not.toBe(STEEL);

  await page.goto("/?github=acme/rigs&rig=rigs/a.toml");

  await expect(page.locator("#notices")).toContainText('github/acme/rigs/rigs/a.toml: schema_version is "9.9.9"; mblint reads "2.0.0"');
  await expect(page.locator("#notices")).toContainText("rigs/a.toml: the folder holds no rig at this path");
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).not.toHaveClass(/selected/);
  await expect(page.locator("[data-board].selected")).toHaveAttribute("data-board", opened!);
  expect(query(page)).toEqual({ github: "acme/rigs" });
});

test("an address naming a folder that holds one rig, and no rig, applies that rig and names it", async ({ page }) => {
  await serveRepository(page, { "rigs/b.toml": rig("b", STEEL) });

  await page.goto("/?github=acme/rigs");

  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);
  await expect(page.locator(`[data-board="${STEEL}"]`)).toHaveClass(/selected/);
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs", rig: "rigs/b.toml" });
});

test("an address naming the only rig of a folder applies it", async ({ page }) => {
  await serveRepository(page, { "rigs/b.toml": rig("b", STEEL) });

  await page.goto("/?github=acme/rigs&rig=rigs/b.toml");

  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);
  await expect(page.locator(`[data-board="${STEEL}"]`)).toHaveClass(/selected/);
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs", rig: "rigs/b.toml" });
});

test("loading by the control a folder that holds one rig applies that rig", async ({ page }) => {
  await serveRepository(page, { "rigs/b.toml": rig("b", STEEL) });
  await page.goto("/");

  await page.locator("#github-open").click();
  await page.locator("#github-address").fill("https://github.com/acme/rigs");
  await page.locator("#github-load").click();

  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);
  await expect(page.locator(`[data-board="${STEEL}"]`)).toHaveClass(/selected/);
});

test("loading a folder by the control names it in the page's address without a new history entry", async ({ page }) => {
  await page.goto("/");
  const entries = await page.evaluate(() => history.length);

  await page.locator("#github-open").click();
  await page.locator("#github-address").fill("https://github.com/acme/rigs");
  await page.locator("#github-load").click();
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]')).toBeVisible();

  expect(query(page)).toEqual({ github: "acme/rigs" });
  expect(await page.evaluate(() => history.length)).toBe(entries);
});

test("applying a rig of the folder adds it to the address, and choosing another board removes it", async ({ page }) => {
  await page.goto("/?github=acme/rigs");
  await page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]').click();
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs", rig: "rigs/a.toml" });

  await page.locator(`[data-board="${STEEL}"]`).click();

  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs" });
});

test("applying a rig from elsewhere removes the folder's rig from the address", async ({ page }) => {
  await page.goto("/?github=acme/rigs");
  await page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]').click();
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs", rig: "rigs/a.toml" });

  await page.locator('[data-new="rig"]').click();
  await page.locator("#editor-close").click();
  await page.locator('[data-rig="local/new-rig.toml"]').click();

  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs" });
});

test("given a rig of the folder named in the address, when a board file is loaded, then the address names the folder alone", async ({
  page,
}) => {
  const board = await readFile(new URL(`../../data/${STEEL}`, import.meta.url), "utf8");
  await page.goto("/?github=acme/rigs");
  await page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]').click();
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs", rig: "rigs/a.toml" });

  await page.locator("#file").setInputFiles({ name: "mine.toml", mimeType: "application/toml", buffer: Buffer.from(board) });

  await expect(page.locator('[data-board="local/mine.toml"]')).toHaveClass(/selected/);
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs" });
});

test("given a rig of the folder named in the address, when a new board is created, then the address names the folder alone", async ({
  page,
}) => {
  await page.goto("/?github=acme/rigs");
  await page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]').click();
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs", rig: "rigs/a.toml" });

  await page.locator('[data-new="board"]').click();

  await expect(page.locator('[data-board^="local/"]')).toHaveClass(/selected/);
  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs" });
});

test("given a public GitHub folder holds one board, one device and two rigs, when the user loads the folder with the GitHub control, then the page lists the board, the device and both rigs and applies no rig", async ({
  page,
}) => {
  await serveRepository(page, { ...OTHER_RIGS, "boards/x.toml": TEMPLATES.board, "devices/y.toml": TEMPLATES.card });
  await page.goto("/");

  await loadByControl(page, "acme/rigs", "rigs/a.toml");

  await expect(page.locator('[data-board="github/acme/rigs/boards/x.toml"]')).toBeVisible();
  await expect(page.locator('[data-part="github/acme/rigs/devices/y.toml"]')).toBeVisible();
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toBeVisible();
  await expect(page.locator("[data-rig].selected")).toHaveCount(0);
});

test("given the page's address names a loaded folder and one of its rigs, when the user loads a folder from another repository, then the new folder replaces both the previous folder and its rig in the address", async ({
  page,
}) => {
  await serveRepository(page, RIGS, "other/rigs");
  await page.goto("/?github=acme/rigs&rig=rigs/b.toml");
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);

  await loadByControl(page, "other/rigs", "rigs/a.toml");

  await expect.poll(() => query(page)).toEqual({ github: "other/rigs" });
});

test("given the page has changed its own address after loading a folder, when the user goes back in the browser, then the browser returns to the page visited before this one", async ({
  page,
}) => {
  await page.goto("/privacy.html");
  await page.goto("/");
  await loadByControl(page, "acme/rigs", "rigs/a.toml");
  expect(query(page)).toEqual({ github: "acme/rigs" });

  await page.goBack();

  await expect(page).toHaveURL(/\/privacy\.html$/);
});

test("given the page's address names a folder and one of its rigs, when the user clears the rig, then the address keeps the folder and drops the rig", async ({
  page,
}) => {
  await page.goto("/?github=acme/rigs&rig=rigs/b.toml");
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);
  expect(query(page)).toEqual({ github: "acme/rigs", rig: "rigs/b.toml" });

  await page.locator("#clear").click();

  await expect.poll(() => query(page)).toEqual({ github: "acme/rigs" });
});

test("given the page's address names a folder that cannot be loaded, when the user opens the address, then the page reports the failure and opens as it would without the folder", async ({
  page,
}) => {
  await page.route("https://api.github.com/repos/acme/gone", (route) => route.fulfill({ status: 404, json: {} }));
  await page.goto("/");
  const opened = await page.locator("[data-board].selected").getAttribute("data-board");

  await page.goto("/?github=acme/gone&rig=rigs/b.toml");

  await expect(page.locator("#notices")).toContainText("The address names no public repository.");
  await expect(page.locator("[data-board].selected")).toHaveAttribute("data-board", opened!);
  await expect(page.locator('[data-rig^="github/"]')).toHaveCount(0);
});

test("given the user loads a folder with the GitHub control and applies one of its rigs, when another person opens the address the user gives them in their own browser, then they see the same folder with the same rig applied", async ({
  browser,
  page,
}) => {
  await serveRepository(page, OTHER_RIGS);
  await page.goto("/");
  await loadByControl(page, "acme/rigs", "rigs/a.toml");
  await page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]').click();
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);

  const theirs = await openElsewhere(browser, page.url());

  await expect(theirs.locator('[data-rig="github/acme/rigs/rigs/b.toml"]')).toHaveClass(/selected/);
  await expect(theirs.locator(`[data-board="${STEEL}"]`)).toHaveClass(/selected/);
});

test("given the page's address names a folder and one of its two rigs, when the user chooses another board and gives the address to another person, then that person opens the address and sees the folder with no rig applied", async ({
  browser,
  page,
}) => {
  await serveRepository(page, OTHER_RIGS);
  await page.goto("/?github=acme/rigs&rig=rigs/a.toml");
  await expect(page.locator('[data-rig="github/acme/rigs/rigs/a.toml"]')).toHaveClass(/selected/);
  await page.locator(`[data-board="${TAICHI}"]`).click();
  await expect(page.locator(`[data-board="${TAICHI}"]`)).toHaveClass(/selected/);

  const theirs = await openElsewhere(browser, page.url());

  await expect(theirs.locator("[data-rig].selected")).toHaveCount(0);
});
