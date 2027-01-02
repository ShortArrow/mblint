import { expect, test } from "@playwright/test";

test("given a board with a controller that names no parent is open in the editor, when the user gives the controller a parent, then the drawing shows the controller under that parent", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#bracket .node").first()).toBeVisible();
  await page.locator('[data-new="board"]').click();
  await expect(page.locator("#editor-path")).toHaveText("local/new-board.toml");
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText('\n[nodes.sata]\ntype = "controller"\niommu_group = 14\n');
  const root = page.locator("#bracket .tree", { has: page.getByText("root_cpu", { exact: true }) });
  const box = root.locator(".node").filter({ has: page.getByText("sata", { exact: true }) });
  await page.waitForTimeout(600);
  await expect(page.locator("#editor-error")).toBeHidden();
  await expect(box).toHaveCount(0);

  await page.keyboard.insertText('parent = "root_cpu"\n');

  await expect(box).toBeVisible();
  await expect(box).toContainText("controller");
});
