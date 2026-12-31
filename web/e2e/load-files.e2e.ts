import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

/** A board that the page does not choose when it opens. */
const AERO = "boards/gigabyte/z890_aero_g.toml";

const CARD = `schema_version = "2.0.0"
id = "disk_card"
name = "Disk card"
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

/** The text of a rig on the board at `board` with `bindings`, one line each. */
function rig(board: string, ...bindings: string[]): string {
  return ['schema_version = "2.0.0"', 'name = "Disk rig"', `board = "${board}"`, "", "[bindings]", ...bindings, ""].join("\n");
}

/** Chooses with the file control one file named `name` holding `text`. */
async function choose(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

/**
 * Drags a file named `name` holding `text` over the report, which is away from the file control, and drops it there. As in a
 * browser, the drop comes only if the page accepted the drag.
 */
async function drop(page: Page, name: string, text: string): Promise<void> {
  const accepted = await page.locator("#report").evaluate(
    (report, [name, text]) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([text!], name!, { type: "application/toml" }));
      const send = (type: string) => report.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
      const accepted = !send("dragover");
      if (accepted) send("drop");
      return accepted;
    },
    [name, text],
  );
  expect(accepted, "the page accepts a file dragged over it").toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

test("given a board file on disk, when the user chooses that file alone with the file control, then the page adds the board to the boards and chooses it", async ({
  page,
}) => {
  await choose(page, "disk-board.toml", await readFile(`../data/${AERO}`, "utf8"));

  await expect(page.locator('#boards [data-board="local/disk-board.toml"]')).toHaveClass(/selected/);
  await expect(page.locator("#boards [data-board].selected")).toHaveCount(1);
});

test("given a device file on disk, when the user chooses that file alone with the file control, then the page adds the device to the parts", async ({
  page,
}) => {
  await choose(page, "disk-card.toml", CARD);

  await expect(page.locator('#parts [data-part="local/disk-card.toml"]')).toContainText("Disk card");
});

test("given a rig file on disk, when the user chooses that file alone with the file control, then the page adds the rig to the rigs and applies it", async ({
  page,
}) => {
  await choose(page, "disk-rig.toml", rig(AERO));

  await expect(page.locator('#rigs [data-rig="local/disk-rig.toml"]')).toHaveClass(/selected/);
  await expect(page.locator(`#boards [data-board="${AERO}"]`)).toHaveClass(/selected/);
});

test("given a device file on disk, when the user drops it on the page away from the file control, then the page adds the device to the parts", async ({
  page,
}) => {
  await drop(page, "disk-card.toml", CARD);

  await expect(page.locator('#parts [data-part="local/disk-card.toml"]')).toContainText("Disk card");
});

test("given a file whose name contains a backslash, when the user drops it on the page, then the page does not add the file and says so", async ({
  page,
}) => {
  await drop(page, "folder\\disk-card.toml", CARD);

  await expect(page.locator("#notices")).toContainText("folder\\disk-card.toml: not loaded");
  await expect(page.locator("#parts")).not.toContainText("Disk card");
});

test("given the user is building a rig, when the user loads a file whose kind is Invalid, then the page reports the file's message with its name", async ({
  page,
}) => {
  await choose(page, "disk-rig.toml", rig(AERO));
  await expect(page.locator('[data-rig="local/disk-rig.toml"]')).toHaveClass(/selected/);

  await choose(page, "nameless.toml", CARD.replace('name = "Disk card"\n', ""));

  await expect(page.locator("#notices")).toContainText(/nameless\.toml: .*missing field `name`/s);
});

test("given a rig names a board and a device the page has and another device it cannot find by path or file name, when the user loads the rig, then the page reports the missing device's path by name", async ({
  page,
}) => {
  await choose(page, "disk-card.toml", CARD);
  await expect(page.locator('[data-part="local/disk-card.toml"]')).toBeVisible();

  await choose(page, "disk-rig.toml", rig(AERO, 'PCIEX16 = "local/disk-card.toml"', 'M2A_CPU = "devices/absent.toml"'));

  await expect(page.locator("#notices")).toContainText("devices/absent.toml");
  await expect(page.locator("#notices")).not.toContainText("disk-card.toml");
});

test("given a rig names a board the page cannot find by path or file name, when the user loads the rig, then the page reports the missing board's path by name", async ({
  page,
}) => {
  await choose(page, "disk-rig.toml", rig("boards/absent-board.toml"));

  await expect(page.locator("#notices")).toContainText("boards/absent-board.toml");
});
