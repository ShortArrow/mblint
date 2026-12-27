import { expect, type Page, test } from "@playwright/test";
import { shot } from "./shot";

const SIDES = ["left", "right"] as const;
type Side = (typeof SIDES)[number];

/** The sidebar whose width the handle `data-resize="<side>"` sets. */
const sidebar = (page: Page, side: Side) => page.locator(`[data-resize="${side}"]`).locator("xpath=..");

/** The drawn width of the sidebar on `side`, in CSS pixels. */
async function width(page: Page, side: Side): Promise<number> {
  return Math.round((await sidebar(page, side).boundingBox())!.width);
}

/** Drags the handle of the sidebar on `side` to the right by `delta` pixels. */
async function drag(page: Page, side: Side, delta: number): Promise<void> {
  const box = (await page.locator(`[data-resize="${side}"]`).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + delta / 2, y);
  await page.mouse.move(x + delta, y);
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

for (const side of SIDES) {
  const wider = side === "left" ? 40 : -40;

  test(`dragging the handle of the ${side} sidebar widens it, and the browser remembers the width`, async ({ page }, testInfo) => {
    const start = await width(page, side);
    await drag(page, side, wider);
    await expect.poll(() => width(page, side)).toBe(start + 40);
    await shot(page, testInfo, `sidebar-${side}-widened`);
    await page.reload();
    await expect(page.locator("#bracket .node").first()).toBeVisible();
    await expect.poll(() => width(page, side)).toBe(start + 40);
  });

  test(`the arrow keys widen the ${side} sidebar by 16 pixels`, async ({ page }) => {
    const start = await width(page, side);
    await page.locator(`[data-resize="${side}"]`).focus();
    await page.keyboard.press(side === "left" ? "ArrowRight" : "ArrowLeft");
    await expect.poll(() => width(page, side)).toBe(start + 16);
  });

  test(`a double click on the handle of the ${side} sidebar restores its width, and the browser forgets the other`, async ({
    page,
  }) => {
    const start = await width(page, side);
    await drag(page, side, wider);
    await expect.poll(() => width(page, side)).toBe(start + 40);
    await page.locator(`[data-resize="${side}"]`).dblclick();
    await expect.poll(() => width(page, side)).toBe(start);
    await page.reload();
    await expect(page.locator("#bracket .node").first()).toBeVisible();
    await expect.poll(() => width(page, side)).toBe(start);
  });
}
