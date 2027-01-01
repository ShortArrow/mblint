import { expect, type Locator, type Page, test } from "@playwright/test";
import { shot } from "./shot";

const BOARD = "boards/asrock/z890_steel_legend_wifi.toml";

/** The text of a card's file named `name` in the parts, `thickness` positions thick and `length` mm long. */
function card(name: string, thickness: number, length: number): string {
  return `schema_version = "2.0.0"
id = "plan_card"
name = "${name}"
type = "card"

[interface]
protocol = "pcie"
generation = 4
lanes = 4

[physical]
edge = "x4"
thickness_slots = ${thickness}
length_mm = ${length}
`;
}

/** Loads into the page a file named `name` holding `text`, as the file control does. */
async function load(page: Page, name: string, text: string): Promise<void> {
  await page.locator("#file").setInputFiles({ name, mimeType: "application/toml", buffer: Buffer.from(text) });
}

/** Loads the card `text` as `file` and places it in `socket`. */
async function place(page: Page, file: string, text: string, socket: string): Promise<void> {
  await load(page, file, text);
  await page.locator(`[data-part="local/${file}"]`).click();
  await page.locator(`#bracket [data-socket="${socket}"]`).click();
}

/** The plan of the PCIe slots. */
function plan(page: Page) {
  return page.getByRole("region", { name: "PCIe slot plan" });
}

/** The control in the heading of the plan. */
function heading(page: Page) {
  return plan(page).getByRole("button", { name: "PCIe slot plan" });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await expect(page.locator('#bracket [data-socket="PCIE1"]')).toBeVisible();
});

test("given a board has PCIe slots, when the user chooses the board, then the plan shows each slot at its position in order", async ({ page }) => {
  await expect(plan(page).locator("[data-plan-position]")).toHaveText([/^PCIE1\s*2$/, /^3$/, /^4$/, /^PCIE2\s*5$/, /^PCIE3\s*6$/]);
  const above = await Promise.all((await page.locator("#bracket [data-socket]").all()).map((node) => node.boundingBox()));
  expect((await plan(page).boundingBox())!.y).toBeGreaterThanOrEqual(Math.max(...above.map((box) => box!.y + box!.height)));
});

test("given a card is thicker than one position, when the user places it in a PCIe slot, then the plan shows it over the positions it covers with its length", async ({ page }) => {
  await place(page, "thick.toml", card("Thick card", 3, 310), "PCIE1");

  const drawn = plan(page).locator('[data-plan-card="PCIE1"]');
  await expect(plan(page).locator('[data-plan-note="2"]')).toHaveText(/^Thick card\s*310 mm$/);
  const label = (await plan(page).getByText("Thick card", { exact: true }).boundingBox())!;
  const own = (await plan(page).locator('[data-plan-position="2"]').boundingBox())!;
  expect(Math.abs(label.y + label.height / 2 - (own.y + own.height / 2))).toBeLessThan(own.height / 2);
  const box = (await drawn.boundingBox())!;
  const rows = await Promise.all([2, 4, 5].map((position) => plan(page).locator(`[data-plan-position="${position}"]`).boundingBox()));
  expect(box.y).toBeGreaterThanOrEqual(rows[0]!.y - 1);
  expect(box.y + box.height).toBeGreaterThan(rows[1]!.y + rows[1]!.height / 2);
  expect(box.y + box.height).toBeLessThanOrEqual(rows[2]!.y + 1);
});

test("given a card reaches over an empty slot, when the user places the card, then the plan marks that slot as covered and names the slot the card is in", async ({ page }) => {
  await expect(plan(page)).not.toContainText("Covered");

  await place(page, "thick.toml", card("Thick card", 4, 310), "PCIE1");

  await expect(plan(page).locator('[data-plan-note="5"]')).toContainText("Covered by card in PCIE1");
  await expect(plan(page).locator('[data-plan-note="6"]')).not.toContainText("Covered");
  await expect(page.getByText("No diagnostics.")).toBeVisible();
});

test("given two cards of different lengths, when the user places both, then the plan draws the longer at the full width and the other in proportion", async ({ page }) => {
  await place(page, "long.toml", card("Long card", 1, 300), "PCIE1");
  await place(page, "short.toml", card("Short card", 1, 150), "PCIE2");

  const [long, short, area] = await Promise.all(
    ['[data-plan-card="PCIE1"]', '[data-plan-card="PCIE2"]', ".plan-row"].map(async (part) => (await plan(page).locator(part).first().boundingBox())!),
  );
  expect(long!.width).toBeCloseTo(area!.width, 0);
  expect(short!.width / long!.width).toBeCloseTo(0.5, 1);
  expect(short!.x).toBeCloseTo(long!.x, 0);
});

test("given a card takes some of the board's positions, when the user places it, then its body says how many it takes and the plan says how many stay free", async ({ page }) => {
  await expect(plan(page).locator('[data-plan-note="2"]')).toHaveText("Free: 5 positions");

  await place(page, "long.toml", card("Long card", 2, 300), "PCIE1");

  await expect(plan(page).locator('[data-plan-card="PCIE1"]').locator(".plan-takes")).toHaveText("2 positions");
  await expect(plan(page).locator('[data-plan-note="4"]')).toHaveText("Free: 3 positions");
  const free = (await plan(page).locator('[data-plan-free="4"]').boundingBox())!;
  const rows = await Promise.all([3, 4, 6].map((position) => plan(page).locator(`[data-plan-note="${position}"]`).boundingBox()));
  const middle = (box: typeof free) => box.y + box.height / 2;
  expect(free.y).toBeGreaterThan(middle(rows[0]!));
  expect(free.y).toBeLessThan(middle(rows[1]!));
  expect(free.y + free.height).toBeGreaterThan(middle(rows[2]!));

  await place(page, "last.toml", card("Last card", 1, 300), "PCIE3");

  await expect(plan(page).locator('[data-plan-card="PCIE3"]').locator(".plan-takes")).toHaveText("1 position");
  await expect(plan(page).locator('[data-plan-note="4"]')).toHaveText("Free: 2 positions");
});

test("given a card is too short for its text, when the user places it, then its body shows only the number of positions, within the body", async ({ page }) => {
  await place(page, "long.toml", card("Long card", 1, 300), "PCIE1");
  await place(page, "none.toml", card("Card of no length", 2, 0), "PCIE2");

  const [body, number, words, whole, wholeWords] = await Promise.all(
    ['[data-plan-card="PCIE2"]', '[data-plan-card="PCIE2"] .plan-takes b', '[data-plan-card="PCIE2"] .plan-takes span', '[data-plan-card="PCIE1"] .plan-takes b', '[data-plan-card="PCIE1"] .plan-takes span'].map(
      async (part) => (await plan(page).locator(part).boundingBox())!,
    ),
  );
  await expect(plan(page).locator('[data-plan-card="PCIE2"] .plan-takes b')).toHaveText("2");
  expect(number!.x).toBeGreaterThanOrEqual(body!.x);
  expect(number!.x + number!.width).toBeLessThanOrEqual(body!.x + body!.width);
  expect(words!.y, "the words do not fit").toBeGreaterThanOrEqual(number!.y + number!.height);
  expect(wholeWords!.y, "the words fit").toBeLessThan(whole!.y + whole!.height / 2);
});

test("given a card reaches over an empty slot, when the user places it, then the slot is marked inside the card's body in its own row", async ({ page }, testInfo) => {
  await place(page, "thick.toml", card("Thick card", 4, 310), "PCIE1");

  const mark = plan(page).locator('[data-plan-card="PCIE1"] [data-plan-under="PCIE2"]');
  await expect(mark).toHaveText(/^✕\s*PCIE2$/);
  const [inner, body, row] = [(await mark.boundingBox())!, (await plan(page).locator('[data-plan-card="PCIE1"]').boundingBox())!, (await plan(page).locator('[data-plan-position="5"]').boundingBox())!];
  expect(Math.abs(inner.y + inner.height / 2 - (row.y + row.height / 2))).toBeLessThan(row.height / 2);
  expect(inner.x + inner.width).toBeLessThanOrEqual(body.x + body.width);
  await expect(plan(page).locator('[data-plan-under="PCIE3"]')).toHaveCount(0);
  await plan(page).scrollIntoViewIfNeeded();
  await shot(page, testInfo, "slot-plan-covered");
});

test("given a card in the parts, when the user places it, then its body in the plan has the hue that marks it in the list", async ({ page }) => {
  await place(page, "thick.toml", card("Thick card", 3, 310), "PCIE1");

  const hue = (colour: string) => {
    const [r, g, b] = colour.match(/[\d.]+/g)!.map(Number) as [number, number, number];
    const [top, low] = [Math.max(r, g, b), Math.min(r, g, b)];
    const turn = top === r ? (g - b) / (top - low) : top === g ? 2 + (b - r) / (top - low) : 4 + (r - g) / (top - low);
    return (turn * 60 + 360) % 360;
  };
  const painted = (found: Locator) => found.evaluate((element) => getComputedStyle(element).backgroundColor);
  const body = await painted(plan(page).locator('[data-plan-card="PCIE1"]'));
  const listed = await painted(page.locator('[data-part="local/thick.toml"] .chip'));
  expect(body, "the body is solid").toMatch(/^rgb\(/);
  expect(Math.abs(hue(body) - hue(listed))).toBeLessThan(3);
  const lightest = (colour: string) => Math.max(...colour.match(/[\d.]+/g)!.slice(0, 3).map(Number));
  expect(lightest(body)).toBeLessThan(lightest(listed));
});

test("given a slot holds a card, when the user places another card that reaches over it, then the card in the slot is drawn over the body of the other", async ({ page }) => {
  await place(page, "inner.toml", card("Inner card", 1, 150), "PCIE2");
  await place(page, "thick.toml", card("Thick card", 4, 300), "PCIE1");

  const inner = plan(page).locator('[data-plan-card="PCIE2"]');
  await inner.scrollIntoViewIfNeeded();
  const onTop = await inner.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  expect(onTop).toBe(true);
  await expect(inner, "the body is solid").toHaveCSS("background-color", /^rgb\(/);
  await expect(plan(page).locator("[data-plan-under]")).toHaveCount(0);
});

test("given a short card has a long name, when the user looks at the plan on a narrow screen, then the name and the length stand whole beside the drawing", async ({ page }) => {
  await place(page, "long.toml", card("Long card", 1, 300), "PCIE1");
  await place(page, "short.toml", card("Short card with quite a long name", 1, 90), "PCIE2");
  await page.setViewportSize({ width: 390, height: 844 });

  const whole = (await plan(page).boundingBox())!;
  const drawing = (await plan(page).locator(".plan-row").first().boundingBox())!;
  for (const text of ["Short card with quite a long name", "90 mm"]) {
    const box = (await plan(page).getByText(text, { exact: true }).boundingBox())!;
    expect(box.x, text).toBeGreaterThanOrEqual(drawing.x + drawing.width);
    expect(box.x + box.width, text).toBeLessThanOrEqual(whole.x + whole.width);
  }
});

test("given a card covers a slot and the ids of the slots are long, when the user looks at the plan on a narrow screen, then the mark stands beside the drawing within the plan", async ({ page }) => {
  const slot = (id: string, index: number) =>
    `[nodes.${id}]\ntype = "socket"\ncategory = "pcie_slot"\nparent = "cpu"\nphysical_form_factor = "x16"\nmax_electrical_lanes = 4\nslot_index = ${index}\n\n`;
  await load(
    page,
    "long_ids.toml",
    `schema_version = "2.0.0"\nvendor = "Test"\nmodel = "Long ids"\n\n[nodes.cpu]\ntype = "root"\nbus = "pcie"\nlanes = 8\ngeneration = 4\n\n${slot("PCIE_X16_SLOT_1", 1)}${slot("PCIE_X16_SLOT_2", 2)}`,
  );
  await page.locator('[data-board="local/long_ids.toml"]').click();
  await place(page, "thick.toml", card("Unbroken_name_of_a_card_that_is_long", 2, 310), "PCIE_X16_SLOT_1");
  await page.setViewportSize({ width: 360, height: 800 });

  const whole = (await plan(page).boundingBox())!;
  const drawing = (await plan(page).locator(".plan-row").first().boundingBox())!;
  for (const text of ["Unbroken_name_of_a_card_that_is_long", "Covered by card in PCIE_X16_SLOT_1"]) {
    const box = (await plan(page).getByText(text, { exact: true }).boundingBox())!;
    expect(box.x, text).toBeGreaterThanOrEqual(drawing.x + drawing.width);
    expect(box.x + box.width, text).toBeLessThanOrEqual(whole.x + whole.width);
  }
});

test("given a board has PCIe slots, when the user looks at the plan, then it says what it leaves out and that distances are not to scale", async ({ page }) => {
  await expect(plan(page)).toContainText("Only PCIe slots and cards are shown. Distances between slots are not to scale. A card's thickness is the whole number of positions its file gives.");
});

test("given a board without a PCIe slot, when the user chooses it, then the page draws no plan", async ({ page }) => {
  await expect(plan(page)).toBeVisible();

  await load(
    page,
    "slotless.toml",
    `schema_version = "2.0.0"\nvendor = "Test"\nmodel = "Slotless"\n\n[nodes.cpu]\ntype = "root"\nbus = "pcie"\nlanes = 4\ngeneration = 4\n\n[nodes.M2_1]\ntype = "socket"\ncategory = "m2_slot"\nparent = "cpu"\nkey = "M"\nsupported_protocols = ["pcie"]\nmax_lanes = 4\n`,
  );
  await page.locator('[data-board="local/slotless.toml"]').click();

  await expect(page.locator('#bracket [data-socket="M2_1"]')).toBeVisible();
  await expect(plan(page)).toHaveCount(0);
});

test("given the plan is open, when the user activates its heading twice, then the plan collapses to the heading and opens again", async ({ page }) => {
  await expect(heading(page)).toHaveAttribute("aria-expanded", "true");

  await heading(page).click();

  await expect(plan(page).locator('[data-plan-position="2"]')).toBeHidden();
  await expect(plan(page).getByText("Only PCIe slots and cards are shown.")).toBeHidden();
  await expect(heading(page)).toHaveAttribute("aria-expanded", "false");

  await heading(page).click();

  await expect(plan(page).locator('[data-plan-position="2"]')).toBeVisible();
  await expect(heading(page)).toHaveAttribute("aria-expanded", "true");
});

test("given the user has collapsed the plan, when the user places a card and chooses another board, then the plan stays collapsed", async ({ page }) => {
  await heading(page).click();

  await place(page, "thick.toml", card("Thick card", 3, 310), "PCIE1");

  await expect(plan(page).locator('[data-plan-card="PCIE1"]')).toBeAttached();
  await expect(plan(page).locator('[data-plan-card="PCIE1"]')).toBeHidden();
  await expect(heading(page)).toHaveAttribute("aria-expanded", "false");

  await page.locator("[data-board]:not(.selected)").first().click();

  await expect(plan(page).locator('[data-plan-card="PCIE1"]')).toHaveCount(0);
  await expect(plan(page).locator("[data-plan-position]").first()).toBeHidden();
  await expect(heading(page)).toHaveAttribute("aria-expanded", "false");
});

test("given the user has collapsed the plan, when the user opens the page again, then the plan is still collapsed", async ({ page }) => {
  await heading(page).click();

  await page.reload();

  await expect(heading(page)).toHaveAttribute("aria-expanded", "false");
  await expect(plan(page).locator("[data-plan-position]").first()).toBeHidden();
});
