import { readPref, removePref, writePref } from "./prefs";
import { dragWidth, moveBorder, PANE_MIN, type Side, storedHeights, storedWidth } from "./resize";

const DEFAULT_WIDTH: Record<Side, number> = { left: 230, right: 280 };

const widthKey = (side: Side) => `mblint-${side}-width`;

/** Draws the sidebar on `side` `width` pixels wide, and stores the width when `store` is set. */
function setWidth(side: Side, width: number, store: boolean): void {
  document.documentElement.style.setProperty(`--${side}-w`, `${width}px`);
  if (store) writePref(widthKey(side), String(width));
}

/**
 * Follows the pointer pressed on `handle` by `down`, passing each move to `move` and calling `end` once it is released,
 * the handle drawn active and the page drawn resizing until then.
 */
function follow(handle: HTMLElement, down: PointerEvent, move: (event: PointerEvent) => void, end: () => void): void {
  handle.setPointerCapture(down.pointerId);
  handle.classList.add("active");
  document.body.classList.add("resizing");
  handle.addEventListener("pointermove", move);
  handle.addEventListener(
    "lostpointercapture",
    () => {
      handle.removeEventListener("pointermove", move);
      handle.classList.remove("active");
      document.body.classList.remove("resizing");
      end();
    },
    { once: true },
  );
}

/** Lets the handle `handle` resize its sidebar by dragging, by the arrow keys, and back to the default by a double click. */
function resizable(handle: HTMLElement): void {
  const side = handle.dataset.resize as Side;
  handle.addEventListener("pointerdown", (down) => {
    down.preventDefault();
    const start = storedWidth(readPref(widthKey(side)), DEFAULT_WIDTH[side]);
    let width = start;
    const move = (event: PointerEvent) => {
      width = dragWidth(side, start, down.clientX, event.clientX);
      setWidth(side, width, false);
    };
    follow(handle, down, move, () => setWidth(side, width, true));
  });
  handle.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowLeft" ? -16 : event.key === "ArrowRight" ? 16 : 0;
    if (step === 0) return;
    event.preventDefault();
    const width = storedWidth(readPref(widthKey(side)), DEFAULT_WIDTH[side]);
    setWidth(side, dragWidth(side, width, 0, step), true);
  });
  handle.addEventListener("dblclick", () => {
    if (side === "left") removePref(widthKey(side));
    else document.documentElement.style.removeProperty(`--${side}-w`);
  });
}

const heightsKey = (side: Side) => `mblint-${side}-heights`;

/** The lists of `sidebar`, in order. */
function listsOf(sidebar: HTMLElement): HTMLElement[] {
  return [...sidebar.querySelectorAll<HTMLElement>(":scope > .full > :not(h2)")];
}

/** The height of `element` inside its border and padding, in pixels. */
function heightInside(element: HTMLElement): number {
  const style = getComputedStyle(element);
  const edges = ["borderTopWidth", "borderBottomWidth", "paddingTop", "paddingBottom"] as const;
  return edges.reduce((height, edge) => height - parseFloat(style[edge]), element.getBoundingClientRect().height);
}

/** Draws the lists of `sidebar` in proportion to `heights`, or as they start when `heights` is null, and stores them when `store` is set. */
function setHeights(sidebar: HTMLElement, heights: number[] | null, store: boolean): void {
  const key = heightsKey(sidebar.dataset.side as Side);
  sidebar.classList.toggle("sized", heights !== null);
  listsOf(sidebar).forEach((list, index) =>
    heights === null ? list.style.removeProperty("--grow") : list.style.setProperty("--grow", String(heights[index])),
  );
  if (store) heights === null ? removePref(key) : writePref(key, JSON.stringify(heights));
}

/**
 * The heights inside the border and padding of the lists of `sidebar` as drawn, the last open list taking any height they leave
 * empty, keeping the stored height of a collapsed list; and which lists are open.
 */
function measureLists(sidebar: HTMLElement): { heights: number[]; open: boolean[] } {
  const lists = listsOf(sidebar);
  const full = sidebar.querySelector<HTMLElement>(":scope > .full")!;
  const stored = storedHeights(readPref(heightsKey(sidebar.dataset.side as Side)), lists.length);
  const open = lists.map((list) => getComputedStyle(list).display !== "none");
  const heights = lists.map((list, index) => (open[index] ? heightInside(list) : (stored?.[index] ?? 2 * PANE_MIN)));
  const shown = [...full.children].filter((child) => getComputedStyle(child).display !== "none");
  const drawn = shown.at(-1)!.getBoundingClientRect().bottom - shown[0].getBoundingClientRect().top;
  const last = open.lastIndexOf(true);
  if (last >= 0) heights[last] += Math.max(0, full.clientHeight - drawn);
  return { heights, open };
}

/** Lets the border `handle` move height between the lists around it by dragging, by the arrow keys, and back to the start by a double click. */
function splittable(handle: HTMLElement): void {
  const sidebar = handle.closest<HTMLElement>(".sidebar")!;
  const border = [...sidebar.querySelectorAll(":scope > .full > h2")].indexOf(handle.parentElement!);
  handle.addEventListener("pointerdown", (down) => {
    down.preventDefault();
    const start = measureLists(sidebar);
    let heights: number[] | null = null;
    const move = (event: PointerEvent) => {
      heights = moveBorder(start.heights, start.open, border, event.clientY - down.clientY);
      setHeights(sidebar, heights, false);
    };
    follow(handle, down, move, () => {
      if (heights !== null) setHeights(sidebar, heights, true);
    });
  });
  handle.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowUp" ? -16 : event.key === "ArrowDown" ? 16 : 0;
    if (step === 0) return;
    event.preventDefault();
    const { heights, open } = measureLists(sidebar);
    setHeights(sidebar, moveBorder(heights, open, border, step), true);
  });
  handle.addEventListener("dblclick", () => setHeights(sidebar, null, true));
}

/**
 * Draws the sidebars at the widths and the lists at the heights the browser stored, and lets their handles and borders
 * change them by dragging, by the arrow keys, and back by a double click.
 */
export function sizePanes(): void {
  for (const side of ["left", "right"] as const) {
    const stored = readPref(widthKey(side));
    if (stored !== null) setWidth(side, storedWidth(stored, DEFAULT_WIDTH[side]), false);
  }
  document.querySelectorAll<HTMLElement>("[data-resize]").forEach(resizable);
  document.querySelectorAll<HTMLElement>(".sidebar[data-side]").forEach((sidebar) => {
    const stored = storedHeights(readPref(heightsKey(sidebar.dataset.side as Side)), listsOf(sidebar).length);
    if (stored !== null) setHeights(sidebar, stored, false);
  });
  document.querySelectorAll<HTMLElement>(".splitter").forEach(splittable);
}
