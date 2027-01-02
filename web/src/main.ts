import "./styles.css";
import init from "./wasm/mblint_wasm";
import { colour } from "./colour";
import { rigBundle, zip } from "./export";
import type { CodeEditor } from "./code";
import { downloadName, edit } from "./editor";
import { escape } from "./escape";
import { dataFiles } from "./files";
import { addLoaded, isLoadableName, type Loaded, resolvePath, resolveRig, sameRig, toWrite } from "./load";
import { catalog, check, type Files, layout, rebind } from "./mblint";
import type { CatalogEntry } from "./report/CatalogEntry";
import type { LayoutNode } from "./report/LayoutNode";
import type { Report } from "./report/Report";
import type { SocketCategory } from "./report/SocketCategory";
import { rigToml, takes } from "./rig";
import { type RigNames, rigNames } from "./rig-names";
import { newFile, newRig, type Template } from "./templates";
import { type Address, fetchRoot, parseAddress, readLink, rootOf, withRepository, writeLink } from "./github";
import { flag, flagValue, readPref, writePref } from "./prefs";
import { sizePanes } from "./panes";
import {
  applyTheme,
  prefersDark,
  resolveTheme,
  storedTheme,
  switchTheme,
  type Theme,
  type ThemeChoice,
  themeChoice,
  toggleTheme,
} from "./theme";
import { bracketHtml, diagnosticsHtml, editable, interfaceText, linksHtml, type Notice, noticesHtml, planHtml, PUBLISH_OFFER } from "./view";

const RIG_PATH = "local/rig.toml";
const LABELS_KEY = "mblint-labels";
const LEFT_KEY = "mblint-left";
const REPORT_KEY = "mblint-report";
const RIG_TEXT_NOT_TAKEN = "The change was not applied. Fix the error in the rig's text in the editor, then try again.";

type Device = Extract<CatalogEntry, { kind: "device" }>;
type RigEntry = Extract<CatalogEntry, { kind: "rig" }>;

let files: Files = dataFiles(
  import.meta.glob<string>("../../data/**/*.toml", { query: "?raw", import: "default", eager: true }),
  "../../data/",
);
let entries: Record<string, CatalogEntry> = {};
let board: string | null = null;
let bindings: Record<string, string> = {};
let selected: string | null = null;
let nodes: Record<string, LayoutNode> | null = null;
let report: Report | null = null;
let notices: Notice[] = [];
let editing: string | null = null;
let pendingEdit: ReturnType<typeof setTimeout> | undefined;
let held = false;
/** The path of the rig applied last, or null before the first. */
let appliedRig: string | null = null;
let refused = false;
let code: CodeEditor | null = null;
let loadingCode: Promise<CodeEditor> | null = null;
let openings = 0;
let link: { address: Address; rig: string | null } | null = null;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** The catalog's `[path, board]` pairs in catalog enumeration order. */
function boards(): [string, Extract<CatalogEntry, { kind: "board" }>][] {
  return Object.entries(entries).flatMap(([path, entry]) => (entry.kind === "board" ? [[path, entry]] : []));
}

/** The catalog's `[path, device]` pairs sorted by device name using `localeCompare`. */
function devices(): [string, Device][] {
  return Object.entries(entries)
    .flatMap(([path, entry]): [string, Device][] => (entry.kind === "device" ? [[path, entry]] : []))
    .sort(([, a], [, b]) => a.name.localeCompare(b.name));
}

/** The catalog's `[path, rig]` pairs sorted by rig name using `localeCompare`. */
function rigs(): [string, RigEntry][] {
  return Object.entries(entries)
    .flatMap(([path, entry]): [string, RigEntry][] => (entry.kind === "rig" ? [[path, entry]] : []))
    .sort(([, a], [, b]) => a.name.localeCompare(b.name));
}

/** Whether the rig being built is the rig `entry` at `path` names, every path it names found. */
function isApplied(path: string, entry: RigEntry): boolean {
  const resolved = resolveRig(entry.board, entry.bindings, files, rootOf(path));
  return board !== null && resolved.missing.length === 0 && sameRig(resolved, { board, bindings });
}

/** Shows the report's status, findings and links. A null report clears the status and shows empty-state messages. */
function renderReport(report: Report | null): void {
  const status = $("status");
  status.className = `status ${report?.status ?? ""}`;
  status.textContent = report?.status ?? "";
  $("report").innerHTML = diagnosticsHtml(report);
  $("links").innerHTML = linksHtml(report);
}

/** Draws the bracket and the plan of the PCIe slots from the rig as last laid out and checked, with the sockets that take the selected part marked. */
function renderBracket(): void {
  $("bracket").innerHTML = bracketHtml(nodes, { entries, report, selected }) + planHtml(nodes, entries, document.documentElement.dataset.plan !== "off");
}

/**
 * Rebuilds the catalog and selects the first board if needed.
 * Lays out and checks the rig without unreadable bindings, adds the error
 * to the notices if either step fails and redraws the page.
 */
function render(): void {
  entries = catalog(files);
  if (board !== null && entries[board]?.kind !== "board") board = null;
  board ??= boards()[0]?.[0] ?? null;
  $<HTMLButtonElement>("new-rig").disabled = board === null;

  $("boards").innerHTML = boards()
    .map(([path, entry]) =>
      editable(
        `<button type="button" class="board-item ${path === board ? "selected" : ""}" data-board="${escape(path)}">
          <small>${escape(entry.vendor)}${path.startsWith("local/") ? " · loaded" : ""}</small><b>${escape(entry.model)}</b>
        </button>`,
        path,
        editing,
      ),
    )
    .join("");

  const parts = devices();
  $("parts").innerHTML = parts.length
    ? parts
        .map(([path, device]) =>
          editable(
            `<button type="button" class="part ${selected === path ? "selected" : ""}" draggable="true" data-part="${escape(path)}">
          <span class="chip" style="background:${colour(path)}"></span>
          <span><b>${escape(device.name)}</b><small class="mono">${escape(interfaceText(device))}${path.startsWith("local/") ? " · loaded" : ""}</small></span>
        </button>`,
            path,
            editing,
          ),
        )
        .join("")
    : `<p class="empty">No parts yet. Load device TOML files to add some.</p>`;

  const rigList = rigs();
  $("rigs").innerHTML = rigList.length
    ? rigList
        .map(([path, entry]) =>
          editable(
            `<button type="button" class="board-item ${isApplied(path, entry) ? "selected" : ""}" data-rig="${escape(path)}">
          <small>${escape(path.slice(path.lastIndexOf("/") + 1))}</small><b>${escape(entry.name)}</b>
        </button>`,
            path,
            editing,
          ),
        )
        .join("")
    : `<p class="empty">No rigs yet. Load rig TOML files to add some.</p>`;

  nodes = null;
  report = null;
  if (board !== null) {
    const left = unreadable(bindings);
    const shown = Object.fromEntries(Object.entries(bindings).filter(([socket]) => !Object.hasOwn(left, socket)));
    const rigFiles = { ...files, [RIG_PATH]: rigToml(board, shown) };
    try {
      nodes = layout(rigFiles, RIG_PATH);
      report = check(rigFiles, RIG_PATH);
    } catch (error) {
      notices = [...notices, (error as Error).message];
    }
  }
  renderBracket();
  renderReport(report);
  $("notices").innerHTML = noticesHtml(shownNotices());
}

/**
 * Whether a change to the rig being built must not be made: the rig open in the editor holds text the page did not take,
 * which writing the change into it would overwrite. Says so in the notices when it must not.
 */
function rigTextNotTaken(): boolean {
  if (!refused || openRig() === null) return false;
  notices = [...notices.filter((notice) => notice !== RIG_TEXT_NOT_TAKEN), RIG_TEXT_NOT_TAKEN];
  $("notices").innerHTML = noticesHtml(shownNotices());
  return true;
}

/** Settles pending edits and stops if the open rig has rejected text. Otherwise installs `part` in `socket`, updates the open rig if possible and redraws. */
function install(socket: string, part: string): void {
  settleEdit();
  if (rigTextNotTaken()) return;
  bindings = { ...bindings, [socket]: part };
  selected = null;
  notices = [];
  writeRig(true);
  render();
}

/** The rig open in the editor, or null when the editor holds no rig. */
function openRig(): [string, RigEntry] | null {
  const entry = editing === null ? undefined : entries[editing];
  return entry?.kind === "rig" ? [editing!, entry] : null;
}

/**
 * Writes the rig being built into the rig open in the editor with `rebind`, keeping a binding
 * whose file was not loaded when `keepUnloaded`, and shows the new text in the editor.
 */
function writeRig(keepUnloaded: boolean): void {
  const open = openRig();
  if (open === null || board === null) return;
  const [path, entry] = open;
  const written = toWrite(entry, { board, bindings }, files, rootOf(path), keepUnloaded);
  const text = rebind(files[path]!, written.board, written.bindings);
  if (text === files[path]) return;
  files = { ...files, [path]: text };
  code?.show(text);
}

/** Takes an edit still waiting in the editor, so that a change made on the page builds on it. */
function settleEdit(): void {
  if (pendingEdit === undefined) return;
  clearTimeout(pendingEdit);
  pendingEdit = undefined;
  takeEdit();
}

/**
 * Reads files with plain names, reports rejected names and adds the files under `local/`.
 * Keeps readable files over invalid replacements. Applies a loaded rig or switches
 * to a different loaded board if the open rig allows it.
 */
async function load(fileList: FileList | File[]): Promise<void> {
  const chosen = [...fileList];
  const refused = chosen.filter((file) => !isLoadableName(file.name));
  const loaded: Loaded[] = await Promise.all(
    chosen
      .filter((file) => isLoadableName(file.name))
      .map(async (file) => ({ name: file.name, contents: await file.text() })),
  );
  if (chosen.length === 0) return;
  settleEdit();
  notices = refused.map((file) => `${file.name}: not loaded, as its name is not a plain file name`);
  add(loaded, true, true);
}

/** Whether a file that `catalog` read as `earlier` is kept when the file loaded in its place is read as `later`. */
function isKept(earlier: CatalogEntry | undefined, later: CatalogEntry): boolean {
  return later.kind === "invalid" && earlier !== undefined && earlier.kind !== "invalid";
}

/**
 * Applies the rig open in the editor again, keeping the part chosen to place, and says so, when a file among `loaded` now supplies a path it names
 * that no file supplied in `earlier`. While the editor holds text the page did not take and another rig is the one being built, that
 * rig stays: taking the text applies the open rig.
 */
function applyOpenRigAgain(earlier: { files: Files }, loaded: string[]): void {
  const open = openRig();
  const gained = open === null ? [] : [...new Set(newlySupplied(open, earlier))].filter((path) => loaded.includes(path));
  if (open === null || gained.length === 0 || (refused && appliedRig !== open[0])) return;
  const chosen = selected;
  applyRig(...open);
  selected = chosen;
  const last = (path: string) => path.slice(path.lastIndexOf("/") + 1);
  notices.push(`${last(open[0])} applied again: ${gained.map(last).join(", ")} ${gained.length === 1 ? "was" : "were"} loaded`);
}

/** The files that supply a path the rig `open` names for a socket, where in `earlier` none did. */
function newlySupplied(open: [string, RigEntry], earlier: { files: Files }): string[] {
  const supplied = (among: Files) => resolveRig(open[1].board, open[1].bindings, among, rootOf(open[0])).bindings;
  const then = supplied(earlier.files);
  return Object.entries(supplied(files))
    .filter(([socket]) => !Object.hasOwn(then, socket))
    .map(([, path]) => path);
}

/** Whether the rig `open` names the chosen board. */
function namesBoard(open: [string, RigEntry]): boolean {
  return resolveRig(open[1].board, {}, files, rootOf(open[0])).board === board;
}

/** Why `catalog` cannot read the file it read as `entry`, or the empty text when it can. */
function readingFault(entry: CatalogEntry): string {
  return entry.kind === "invalid" ? entry.message : "";
}

/**
 * Adds `loaded` under `local/`, each file taking the effect of its kind, and shows the change,
 * keeping a file that can be read when the file loaded in its place cannot,
 * offering the steps for publishing a rig when `offer` is set and a rig was applied.
 * When `staying`, the editor keeps the file it holds, and the last board in `loaded` is chosen as a board in the list is:
 * not when it is the chosen board, and not when the rig open in the editor holds text the page did not take.
 * When the load applied no rig, that choice is written into the open rig, or the page says it was not made;
 * the open rig is applied in place of that when the board chosen is the one it names.
 * When the load holds no board and applied no rig, the open rig is applied if the load holds a file it names,
 * and the page says so.
 */
function add(loaded: Loaded[], offer = false, staying = false): void {
  let applied = false;
  let chose = false;
  const opened = editing;
  const before = { files, entries };
  const guarded = staying && refused && openRig() !== null;
  files = addLoaded(files, loaded);
  entries = catalog(files);
  const kept = loaded.filter(({ name }) => isKept(before.entries[`local/${name}`], entries[`local/${name}`]!));
  const keptNotices = kept.map(({ name }) => `${name}: ${readingFault(entries[`local/${name}`]!)}; the earlier file is kept`);
  notices.push(...keptNotices);
  if (kept.length) {
    files = { ...files, ...Object.fromEntries(kept.map(({ name }) => [`local/${name}`, before.files[`local/${name}`]!])) };
    entries = catalog(files);
  }
  const taken = loaded.filter((file) => !kept.includes(file));
  const last = taken.filter(({ name }) => entries[`local/${name}`]!.kind === "board").at(-1)?.name;
  for (const { name } of taken) {
    const entry = entries[`local/${name}`]!;
    if (entry.kind === "invalid") {
      notices.push(`${name}: ${entry.message}`);
    } else if (entry.kind === "board" && staying) {
      if (name !== last || `local/${name}` === board) continue;
      chose = true;
      if (guarded) continue;
      showLink(null);
      board = `local/${name}`;
      bindings = {};
    } else if (entry.kind === "board") {
      showLink(null);
      board = `local/${name}`;
      bindings = {};
    } else if (entry.kind === "rig") {
      applyBrought(`local/${name}`);
      applied = true;
    }
  }
  if (offer && applied) notices.push(PUBLISH_OFFER);
  if (chose && !applied && !rigTextNotTaken()) {
    const open = openRig();
    if (open !== null && namesBoard(open)) applyRig(...open);
    else writeRig(false);
  } else if (staying && last === undefined && !applied) {
    applyOpenRigAgain(
      before,
      taken.map(({ name }) => `local/${name}`),
    );
  }
  if (loaded.some((file) => `local/${file.name}` === opened && !kept.includes(file))) void openEditor(opened, keptNotices);
  else render();
}

/**
 * Adds the files `loaded` from the repository whose prefix is `root` in place of those loaded from
 * it before, and shows the change. `named` is the path in the folder that the page's address gives for a rig, or null.
 * Without it, the repository's rig is applied when it holds exactly one. When no rig of the repository is applied, here
 * or by the caller for `named`, the rig open in the editor is applied again if the repository holds a file it names that
 * none supplied before.
 */
function addRepository(root: string, loaded: Files, skipped: { path: string; reason: string }[], named: string | null): void {
  settleEdit();
  const before = { files, entries };
  files = withRepository(files, root, loaded);
  entries = catalog(files);
  notices = skipped.map(({ path, reason }) => `${path}: not loaded, as ${reason}`);
  const own = Object.keys(loaded).map((path) => [path, entries[path]!] as const);
  for (const [path, entry] of own) if (entry.kind === "invalid") notices.push(`${path}: ${entry.message}`);
  const repositoryRigs = own.filter(([, entry]) => entry.kind === "rig");
  const reloaded = editing?.startsWith(root) ?? false;
  const awaited = named !== null && entries[root + named]?.kind === "rig";
  if (named === null && repositoryRigs.length === 1) applyBrought(repositoryRigs[0]![0]);
  else if (!reloaded && !awaited) applyOpenRigAgain(before, Object.keys(loaded));
  if (reloaded) void openEditor(editing !== null && editing in files ? editing : null);
  else render();
}

/**
 * Applies the rig chosen from the rigs at `path`. When another rig is open in the editor, an edit to it still waiting is
 * taken first; if it then holds text the page did not take, the chosen rig is not applied and the page says the change
 * was not applied; otherwise the editor shows the chosen rig in its place, and the page says so and nothing more about
 * the rig that was open.
 */
function applyChosen(path: string): void {
  const was = openRig() !== null && editing !== path ? editing : null;
  if (was !== null) settleEdit();
  if (was !== null && rigTextNotTaken()) return;
  if (was !== null) notices = [];
  applyRig(path, entries[path] as RigEntry);
  if (was !== null) follow(path, was);
}

/**
 * Applies the rig at `path` that a load, a new file or the page's address brings. When another rig is open in the
 * editor, an edit to it still waiting is taken first, if the caller has not taken it; then, unless it holds text the page
 * did not take, the editor shows the applied rig in its place and the page says so. This leaves text not taken in the
 * editor with its rig; making a new rig then opens the new one over it.
 */
function applyBrought(path: string): void {
  const was = openRig() !== null && editing !== path ? editing : null;
  if (was !== null) settleEdit();
  applyRig(path, entries[path] as RigEntry);
  if (was !== null && !refused) follow(path, was);
}

/** Shows the rig at `path` in the editor in place of the rig at `was`, with an undo history of its own, and says so. */
function follow(path: string, was: string): void {
  editing = path;
  $("editor-path").textContent = path;
  code?.open(files[path] ?? "");
  notices.push(`${path} was applied and is open in the editor in place of ${was}.`);
}

/** Chooses the board of the rig in the file at `path` and takes its bindings, noting the paths no file supplies. */
function applyRig(path: string, entry: RigEntry): void {
  appliedRig = path;
  const name = path.slice(path.lastIndexOf("/") + 1);
  if (link !== null) {
    const root = repositoryRoot(link.address);
    showLink(path.startsWith(root) ? path.slice(root.length) : null);
  }
  const resolved = resolveRig(entry.board, entry.bindings, files, rootOf(path));
  board = resolved.board;
  bindings = resolved.bindings;
  selected = null;
  if (resolved.missing.length) notices.push(`${name} names files that were not loaded: ${resolved.missing.join(", ")}`);
}

/** The notices of the last action, then one for each binding the bracket and the report leave out because the page cannot read its file. */
function shownNotices(): typeof notices {
  return [...notices, ...Object.entries(unreadable(bindings)).map(([socket, path]) => `${socket} is left out: ${path} cannot be read`)];
}

/** The bindings among `resolved` whose file the page cannot read: the bracket and the report leave them out. */
function unreadable(resolved: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(resolved).filter(([, path]) => entries[path]?.kind === "invalid"));
}

/**
 * Does nothing if `path` is already selected. Otherwise takes any pending edit first.
 * If the open rig has rejected text, keeps the current board. Otherwise switches
 * boards, clears bindings, updates the open rig and redraws.
 */
function chooseBoard(path: string): void {
  if (path === board) return;
  settleEdit();
  if (rigTextNotTaken()) return;
  showLink(null);
  board = path;
  bindings = {};
  notices = [];
  writeRig(false);
  render();
}

/** What the rig open in the editor may name while its text names `named` as its board. */
function namesForRig(named: string): RigNames {
  const root = rootOf(editing ?? "");
  const path = resolvePath(named, files, root);
  const nodes = path !== null && entries[path]?.kind === "board" ? layout({ [path]: files[path]!, [RIG_PATH]: rigToml(path, {}) }, RIG_PATH) : null;
  return rigNames(entries, nodes, root);
}

/** The editor, created once however often it is asked for while CodeMirror loads. */
function loadCode(): Promise<CodeEditor> {
  loadingCode ??= import("./code").then(({ codeEditor }) =>
    codeEditor($("editor-text"), () => (editing === null ? null : (entries[editing]?.kind ?? null)), scheduleEdit, namesForRig),
  );
  return loadingCode;
}

/**
 * Opens the file at `path` in the editor, loading the editor the first time, or closes it when
 * `path` is null. Of the calls made while the editor loads, the last one decides what is open.
 * Opening a rig applies it and leaves `standing` as the only notices.
 */
async function openEditor(path: string | null, standing: string[] = []): Promise<void> {
  const opening = ++openings;
  if (path !== null && code === null) code = await loadCode();
  if (opening !== openings) return;
  settleEdit();
  editing = path;
  $("editor").hidden = path === null;
  $("editor-path").textContent = path ?? "";
  code?.open(path === null ? "" : (files[path] ?? ""));
  showRefusal(null);
  const rig = openRig();
  if (rig !== null) {
    notices = [...standing];
    applyRig(...rig);
  }
  render();
}

/**
 * Shows why the editor's text is not taken, or hides the reason when `reason` is null. Without a reason, the notice that
 * a change was not applied for it no longer holds and is taken out of the notices to draw.
 */
function showRefusal(reason: string | null): void {
  const error = $("editor-error");
  refused = reason !== null;
  if (!refused) notices = notices.filter((notice) => notice !== RIG_TEXT_NOT_TAKEN);
  error.hidden = reason === null;
  error.textContent = reason ?? "";
  code?.mark(reason);
}

/**
 * Keeps an edit still waiting in the editor from being taken until it is settled, as taking it redraws the page. Used
 * while a part is dragged; a drop on a socket settles it, and otherwise `releaseEdit` does.
 */
function holdEdit(): void {
  if (pendingEdit === undefined) return;
  clearTimeout(pendingEdit);
  held = true;
}

/**
 * Takes an edit held for a drag. The end of the drag calls it, and so does the pointer's next move, which the browser
 * reports only once no drag is under way: the end of a drag is not reported for an element redrawn meanwhile.
 */
function releaseEdit(): void {
  if (held) settleEdit();
}

/** Takes the editor's text as the file being edited after a quarter of a second without another edit. */
function scheduleEdit(): void {
  clearTimeout(pendingEdit);
  pendingEdit = setTimeout(takeEdit, 250);
}

/** Takes the editor's text as the file being edited and evaluates it, or says why the text is not taken. */
function takeEdit(): void {
  pendingEdit = undefined;
  held = false;
  if (editing === null || code === null) return;
  const result = edit(files, editing, code.text());
  if ("refused" in result) {
    showRefusal(result.refused);
    return;
  }
  showRefusal(null);
  files = result.files;
  notices = [];
  entries = catalog(files);
  const rig = openRig();
  if (rig !== null) applyRig(...rig);
  render();
}

/** Hands `blob` to the browser as a download named `name`. */
function save(blob: Blob, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

type List = "boards" | "parts" | "rigs";
type Fold = List | "plan";
type Flag = "labels" | "left" | "report" | Fold;

const FOLDS: Fold[] = ["boards", "parts", "rigs", "plan"];
const FLAG_KEYS: Record<Flag, string> = {
  labels: LABELS_KEY,
  left: LEFT_KEY,
  report: REPORT_KEY,
  boards: "mblint-boards",
  parts: "mblint-parts",
  rigs: "mblint-rigs",
  plan: "mblint-plan",
};

/** Keeps `sidebar`, just collapsed under the pointer, from opening on hover until the pointer leaves it. */
function holdCollapsed(sidebar: HTMLElement | null): void {
  if (sidebar === null || !sidebar.matches(":hover")) return;
  sidebar.classList.add("held");
  sidebar.addEventListener("pointerleave", () => sidebar.classList.remove("held"), { once: true });
}

/** Sets the flag that the document attribute `data-<name>` shows, and stores it. */
function setFlag(name: Flag, on: boolean): void {
  document.documentElement.dataset[name] = flagValue(on);
  writePref(FLAG_KEYS[name], flagValue(on));
}

/** Shows `name`, a list of the left sidebar or the plan of the PCIe slots, open or collapsed, and tells the control in its heading. */
function showFold(name: Fold, open: boolean): void {
  document.documentElement.dataset[name] = flagValue(open);
  document.querySelector(`[data-fold="${name}"]`)?.setAttribute("aria-expanded", String(open));
}

document.documentElement.dataset.theme = resolveTheme(storedTheme(), prefersDark());
document.documentElement.dataset.labels = flagValue(flag(readPref(LABELS_KEY), false));
document.documentElement.dataset.left = flagValue(flag(readPref(LEFT_KEY), true));
document.documentElement.dataset.report = flagValue(flag(readPref(REPORT_KEY), true));
for (const name of FOLDS) showFold(name, flag(readPref(FLAG_KEYS[name]), true));
sizePanes();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (themeChoice(storedTheme()) === "system") applyTheme("system");
});

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  for (const menu of document.querySelectorAll(".new-menu[open]")) if (!menu.contains(target)) menu.removeAttribute("open");
  const remove = target.closest<HTMLElement>("[data-remove]");
  if (remove) {
    settleEdit();
    if (rigTextNotTaken()) return;
    const { [remove.dataset.remove!]: _, ...rest } = bindings;
    bindings = rest;
    writeRig(true);
    render();
    return;
  }
  const create = target.closest<HTMLElement>("[data-new]");
  if (create) {
    create.closest("details")?.removeAttribute("open");
    const kind = create.dataset.new!;
    if (kind === "rig" && board === null) return;
    const file = kind === "rig" ? newRig(files, board!, bindings) : newFile(files, kind as Template);
    notices = [];
    add([file]);
    void openEditor(`local/${file.name}`);
    return;
  }
  const open = target.closest<HTMLElement>("[data-edit]");
  if (open) {
    void openEditor(open.dataset.edit === editing ? null : open.dataset.edit!);
    return;
  }
  const fold = target.closest<HTMLElement>("[data-fold]");
  if (fold) {
    const name = fold.dataset.fold as Fold;
    const open = document.documentElement.dataset[name] !== "on";
    showFold(name, open);
    writePref(FLAG_KEYS[name], flagValue(open));
    return;
  }
  const opener = target.closest<HTMLElement>("[data-open]");
  if (opener) {
    setFlag(opener.dataset.open as Flag, true);
    return;
  }
  const toggle = target.closest<HTMLElement>("[data-toggle]");
  if (toggle) {
    const name = toggle.dataset.toggle as Flag;
    const on = document.documentElement.dataset[name] !== "on";
    setFlag(name, on);
    if (!on) holdCollapsed(toggle.closest<HTMLElement>(".sidebar"));
    return;
  }
  const choice = target.closest<HTMLElement>("[data-board]");
  if (choice) {
    chooseBoard(choice.dataset.board!);
    return;
  }
  const rig = target.closest<HTMLElement>("[data-rig]");
  if (rig) {
    const path = rig.dataset.rig!;
    notices = [];
    applyChosen(path);
    render();
    return;
  }
  const part = target.closest<HTMLElement>("[data-part]");
  if (part) {
    selected = selected === part.dataset.part ? null : part.dataset.part!;
    render();
    return;
  }
  const socket = target.closest<HTMLElement>("[data-socket]");
  if (socket && selected !== null && socket.classList.contains("target")) install(socket.dataset.socket!, selected);
});

/**
 * Selects the part being dragged and marks the sockets that take it, leaving the part's own element in place: Firefox and
 * WebKit give up a drag whose element is redrawn.
 */
function selectDragged(part: HTMLElement): void {
  selected = part.dataset.part!;
  for (const other of document.querySelectorAll("#parts .part")) other.classList.toggle("selected", other === part);
  renderBracket();
}

document.addEventListener("dragstart", (event) => {
  const part = (event.target as HTMLElement).closest<HTMLElement>("[data-part]");
  if (part && event.dataTransfer) {
    selectDragged(part);
    holdEdit();
    event.dataTransfer.setData("text/x-mblint-part", part.dataset.part!);
  }
});
/** Returns the category of the socket named `socket` in the bracket as drawn, or `undefined` if it has no such socket. */
function categoryOf(socket: string): SocketCategory | undefined {
  const node = [...document.querySelectorAll<HTMLElement>("#bracket [data-socket]")].find((each) => each.dataset.socket === socket);
  return node?.dataset.category as SocketCategory | undefined;
}

document.addEventListener("dragend", releaseEdit);
document.addEventListener("pointermove", releaseEdit);
document.addEventListener("dragover", (event) => {
  const types = event.dataTransfer?.types ?? [];
  const onTarget = (event.target as HTMLElement).closest(".node.socket.target");
  if (types.includes("Files") || (types.includes("text/x-mblint-part") && onTarget)) {
    event.preventDefault();
    document.body.classList.toggle("dropping", types.includes("Files"));
  }
});
document.addEventListener("dragleave", (event) => {
  if (event.relatedTarget === null) document.body.classList.remove("dropping");
});
document.addEventListener("drop", (event) => {
  document.body.classList.remove("dropping");
  const transfer = event.dataTransfer;
  if (!transfer) return;
  event.preventDefault();
  if (transfer.files.length) {
    void load(transfer.files);
    return;
  }
  const socket = (event.target as HTMLElement).closest<HTMLElement>(".node.socket.target")?.dataset.socket;
  const part = transfer.getData("text/x-mblint-part");
  if (socket === undefined) return;
  settleEdit();
  const category = categoryOf(socket);
  if (category !== undefined && takes(entries, part, category)) install(socket, part);
});

$<HTMLInputElement>("file").addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  if (input.files) void load(input.files).then(() => (input.value = ""));
});
$("export").addEventListener("click", () => {
  settleEdit();
  if (board === null) return;
  const marked = rigs().find(([path, entry]) => isApplied(path, entry));
  const name = (marked?.[1].name ?? "rig").replace(/[^\w.-]/g, "_");
  save(new Blob([zip(rigBundle(files, board, bindings, name))], { type: "application/zip" }), `${name}.zip`);
  notices = [...notices.filter((notice) => notice !== PUBLISH_OFFER), PUBLISH_OFFER];
  $("notices").innerHTML = noticesHtml(shownNotices());
});

$("editor-close").addEventListener("click", () => void openEditor(null));
$("editor-download").addEventListener("click", () => {
  clearTimeout(pendingEdit);
  takeEdit();
  if (editing !== null) save(new Blob([files[editing] ?? ""], { type: "application/toml" }), downloadName(editing));
});

$("clear").addEventListener("click", () => {
  settleEdit();
  if (rigTextNotTaken()) return;
  showLink(null);
  bindings = {};
  notices = [];
  writeRig(false);
  render();
});
$("theme").addEventListener("click", (event) =>
  switchTheme(toggleTheme(document.documentElement.dataset.theme as Theme), event.currentTarget as HTMLElement),
);
/** Closes `dialog` when a click lands on its backdrop, outside the box it draws. */
function closesOnClickOutside(dialog: HTMLDialogElement): void {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

const github = $<HTMLDialogElement>("github");
$("github-open").addEventListener("click", () => {
  $("github-error").hidden = true;
  github.showModal();
});
closesOnClickOutside(github);
$("github-close").addEventListener("click", () => github.close());
$<HTMLFormElement>("github-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = $("github-error");
  const showError = (message: string) => {
    error.textContent = message;
    error.hidden = false;
  };
  const address = parseAddress($<HTMLInputElement>("github-address").value);
  if (address === null) {
    showError("Give the address of a repository on github.com, such as https://github.com/owner/repo.");
    return;
  }
  const button = $<HTMLButtonElement>("github-load");
  button.disabled = true;
  error.hidden = true;
  const refused = await loadFolder(address);
  button.disabled = false;
  if (refused === null) github.close();
  else showError(refused);
});

/** The prefix under which the files of the repository holding the folder `at` are kept. */
function repositoryRoot(at: Address): string {
  return `github/${at.owner}/${at.repo}/`;
}

/** Names the loaded folder in the page's address, with the rig at `rig` from it unless null, adding no history entry. */
function showLink(rig: string | null): void {
  if (link === null) return;
  link = { ...link, rig };
  history.replaceState(history.state, "", writeLink(link.address, rig));
}

/**
 * Loads the folder `at` from GitHub and names it in the page's address, applying its rig when it
 * holds exactly one and the address gives no path `named` for a rig; why it was not loaded, or null.
 */
async function loadFolder(at: Address, named: string | null = null): Promise<string | null> {
  try {
    const root = await fetchRoot(at, (url) => fetch(url));
    if ("refused" in root) return root.refused;
    link = { address: at, rig: null };
    showLink(null);
    addRepository(repositoryRoot(at), root.files, root.skipped, named);
    return null;
  } catch {
    return "GitHub could not be reached.";
  }
}

/** Loads the folder the page's address names and applies the rig it names from it, reporting what fails. */
async function openLink(): Promise<void> {
  const named = readLink(location.search);
  if (named === null) return;
  if (named.address === null) {
    notices = [...notices, "The page's address names no folder of a repository on github.com."];
    render();
    return;
  }
  const refused = await loadFolder(named.address, named.rig);
  if (refused !== null) notices = [...notices, refused];
  else if (named.rig !== null) {
    const path = repositoryRoot(named.address) + named.rig;
    const entry = entries[path];
    if (entry?.kind === "rig") applyBrought(path);
    else notices = [...notices, `${named.rig}: the folder holds no rig at this path`];
  }
  render();
}

const settings = $<HTMLDialogElement>("settings");
const publish = $<HTMLDialogElement>("publish");
$("notices").addEventListener("click", (event) => {
  if ((event.target as Element).closest("[data-publish]")) publish.showModal();
});
closesOnClickOutside(publish);

$("settings-open").addEventListener("click", () => {
  const choice = themeChoice(storedTheme());
  settings.querySelectorAll<HTMLInputElement>("input[name=theme]").forEach((input) => (input.checked = input.value === choice));
  $<HTMLInputElement>("labels").checked = document.documentElement.dataset.labels === "on";
  settings.showModal();
});
closesOnClickOutside(settings);
settings.addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name === "theme") switchTheme(input.value as ThemeChoice, input);
  else if (input.id === "labels") setFlag("labels", input.checked);
});

await init();
render();
await openLink();
