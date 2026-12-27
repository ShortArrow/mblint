import type { Page, TestInfo } from "@playwright/test";

/** Saves a picture of the page as `screenshots/<browser>/<name>.png`, for a person to read after the run. */
export async function shot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await page.screenshot({ path: `screenshots/${testInfo.project.name}/${name}.png` });
}
