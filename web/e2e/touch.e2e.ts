import { expect, type Page, test } from "@playwright/test";
import { shot } from "./shot";

const SIDES = ["left", "right"] as const;
type Side = (typeof SIDES)[number];

/** The drawn width of the sidebar on `side`, in CSS pixels. */
async function width(page: Page, side: Side): Promise<number> {
  const box = await page.locator(`[data-resize="${side}"]`).locator("xpath=..").boundingBox();
  return Math.round(box!.width);
}

/** Drags the handle of the sidebar on `side` to the right by `delta` pixels with one finger. */
async function fingerDrag(page: Page, side: Side, delta: number): Promise<void> {
  const box = (await page.locator(`[data-resize="${side}"]`).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const session = await page.context().newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove", at: number) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x: at, y }] });
  await finger("touchStart", x);
  await finger("touchMove", x + delta / 2);
  await finger("touchMove", x + delta);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
});

for (const side of SIDES) {
  test(`given a touch screen, when a finger drags the handle of the ${side} sidebar, then it widens and the browser remembers the width`, async ({
    page,
  }, testInfo) => {
    const start = await width(page, side);
    await page.evaluate((side) => {
      const handle = document.querySelector(`[data-resize="${side}"]`)!;
      handle.addEventListener("pointerdown", (down) =>
        document.body.setAttribute("data-pressed-by", (down as PointerEvent).pointerType),
      );
    }, side);

    await fingerDrag(page, side, side === "left" ? 40 : -40);

    await expect(page.locator("body")).toHaveAttribute("data-pressed-by", "touch");
    await expect.poll(() => width(page, side)).toBe(start + 40);
    await shot(page, testInfo, `sidebar-${side}-widened`);
    await page.reload();
    await expect(page.locator("#bracket .node").first()).toBeVisible();
    await expect.poll(() => width(page, side)).toBe(start + 40);
  });
}

test("given a touch screen, when a finger taps outside the settings dialog, then it closes, and a tap inside it does not close it", async ({
  page,
}) => {
  await page.locator("#settings-open").tap();
  const dialog = page.locator("dialog#settings");
  await expect(dialog).toBeVisible();
  await dialog.locator("h2").tap();
  await expect(dialog).toBeVisible();

  await page.touchscreen.tap(4, 4);

  await expect(dialog).toBeHidden();
});

test("given a touch screen, when a finger taps the theme button, then the theme switches and is kept after a reload", async ({
  page,
}) => {
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");

  await page.locator("#theme").tap();

  await expect(html).not.toHaveAttribute("data-theme", before!);
  const after = await html.getAttribute("data-theme");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", after!);
});
