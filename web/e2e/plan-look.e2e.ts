import { expect, type Page, test } from "@playwright/test";

const BOARD = "boards/asrock/z890_steel_legend_wifi.toml";
const CARDS = [
  { file: "gpu.toml", name: "GeForce RTX 4090 Founders Edition", thickness: 3, length: 304, socket: "PCIE1" },
  { file: "nic.toml", name: "10 Gigabit Ethernet PCIe Network Adapter", thickness: 1, length: 90, socket: "PCIE3" },
];

async function build(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator(`[data-board="${BOARD}"]`).click();
  await expect(page.locator('#bracket [data-socket="PCIE1"]')).toBeVisible();
  for (const { file, name, thickness, length, socket } of CARDS) {
    const text = `schema_version = "2.0.0"\nid = "look"\nname = "${name}"\ntype = "card"\n\n[interface]\nprotocol = "pcie"\ngeneration = 4\nlanes = 4\n\n[physical]\nedge = "x4"\nthickness_slots = ${thickness}\nlength_mm = ${length}\n`;
    await page.locator("#file").setInputFiles({ name: file, mimeType: "application/toml", buffer: Buffer.from(text) });
    await page.locator(`[data-part="local/${file}"]`).click();
    await page.locator(`#bracket [data-socket="${socket}"]`).click();
  }
  await expect(page.locator("[data-plan-card]")).toHaveCount(2);
}

for (const scheme of ["dark", "light"] as const) {
  test(`the plan open and collapsed, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await build(page);
    await page.locator(".plan").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `screenshots/fold-open-${scheme}.png`, fullPage: true });
    await page.locator('[data-fold="plan"]').click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `screenshots/fold-closed-${scheme}.png`, fullPage: true });
  });
}

test("the collapsed plan on a narrow screen", async ({ page }) => {
  await build(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".plan").screenshot({ path: "screenshots/fold-narrow-open.png" });
  await page.locator('[data-fold="plan"]').click();
    await page.waitForTimeout(400);
  await page.locator(".plan").screenshot({ path: "screenshots/fold-narrow-closed.png" });
});
