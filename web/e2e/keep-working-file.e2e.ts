import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

const BOARD = new URL("../../data/boards/asrock/z890_steel_legend_wifi.toml", import.meta.url);

/** Loads into the page a file named `name` holding `text`, as the file control does. */
async function load(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

test("given a loaded board in use, when a file of its name that cannot be read is loaded, then the board stays and a notice says the earlier file is kept", async ({
  page,
}) => {
  const mine = (await readFile(BOARD, "utf8")).replace('model = "Z890 Steel Legend WiFi"', 'model = "Mine"');
  await page.goto("/");
  await load(page, "mine.toml", mine);
  const board = page.locator('[data-board="local/mine.toml"]');
  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine");

  await load(page, "mine.toml", 'schema_version = "2.0.0"\nvendor =\n');

  await expect(page.locator("#notices .notice")).toHaveCount(1);
  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine");
  await expect(page.locator("#notices")).toContainText("mine.toml: ");
  await expect(page.locator("#notices")).toContainText("the file loaded before is kept");
});

test("given a loaded board in use, when a readable file of its name is loaded, then it replaces the earlier file", async ({ page }) => {
  const mine = (await readFile(BOARD, "utf8")).replace('model = "Z890 Steel Legend WiFi"', 'model = "Mine"');
  await page.goto("/");
  await load(page, "mine.toml", mine);
  const board = page.locator('[data-board="local/mine.toml"]');
  await expect(board).toContainText("Mine");

  await load(page, "mine.toml", mine.replace('model = "Mine"', 'model = "Mine, revised"'));

  await expect(board).toHaveClass(/selected/);
  await expect(board).toContainText("Mine, revised");
});
