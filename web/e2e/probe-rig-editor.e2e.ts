import { expect, test, type Page } from "@playwright/test";

/** Draws a source and a target that records a drop, drags one onto the other, and returns what the target recorded. */
async function dropped(page: Page, source: string, onStart: string): Promise<string> {
  await page.setContent(`
    <div id="list">${source}</div>
    <div id="target" style="width:200px;height:200px;margin-top:40px;background:#ccc"></div>
    <script>
      document.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/x-probe", "part");
        ${onStart}
      });
      document.addEventListener("dragover", (event) => event.preventDefault());
      document.addEventListener("drop", (event) => {
        event.preventDefault();
        document.getElementById("target").dataset.got = event.dataTransfer.getData("text/x-probe") || "empty";
      });
    </script>`);
  await page.locator("#source").dragTo(page.locator("#target"));
  return (await page.locator("#target").getAttribute("data-got")) ?? "no drop";
}

const BUTTON = '<button type="button" id="source" draggable="true"><span>part</span></button>';
const DIV = '<div id="source" draggable="true" style="width:100px;height:30px;background:#99f">part</div>';
const REDRAW = `document.getElementById("list").innerHTML = document.getElementById("list").innerHTML;`;

test("probe: a div is dropped", async ({ page }) => {
  expect(await dropped(page, DIV, "")).toBe("part");
});

test("probe: a button is dropped", async ({ page }) => {
  expect(await dropped(page, BUTTON, "")).toBe("part");
});

test("probe: a div redrawn when its drag starts is dropped", async ({ page }) => {
  expect(await dropped(page, DIV, REDRAW)).toBe("part");
});

test("probe: a button redrawn when its drag starts is dropped", async ({ page }) => {
  expect(await dropped(page, BUTTON, REDRAW)).toBe("part");
});
