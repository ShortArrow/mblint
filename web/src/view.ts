import { type Block, linkGbps, rootBars, scaleFor, socketBars } from "./bars";
import { bodyColour, colour } from "./colour";
import { downloadName } from "./editor";
import { escape } from "./escape";
import { plan, type PlanCard } from "./plan";
import type { CatalogEntry } from "./report/CatalogEntry";
import type { LayoutNode } from "./report/LayoutNode";
import type { LinkWidth } from "./report/LinkWidth";
import type { Report } from "./report/Report";
import { takes } from "./rig";
import { bracket, type TreeNode } from "./tree";

const BAR_PX = 112;

type Device = Extract<CatalogEntry, { kind: "device" }>;
type Socket = Extract<LayoutNode, { kind: "socket" }>;

/** What drawing the bracket needs besides its layout: the catalog, the report on it and the part selected for placing. */
export type BracketContext = {
  entries: Record<string, CatalogEntry>;
  report: Report | null;
  selected: string | null;
};

type Scale = { gbps: number; lane: number };

/** The list item `item` with the control that opens the file at `path` in the editor, marked when `path` is `editing`. */
export function editable(item: string, path: string, editing: string | null): string {
  return `<div class="item">${item}<button type="button" class="tool edit ${path === editing ? "selected" : ""}" data-edit="${escape(path)}" title="Edit ${escape(downloadName(path))}">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 2.5l3 3-8 8h-3v-3zM9 4l3 3" /></svg>
  </button></div>`;
}

/** The generation and the lane count of `link`, as in `Gen4 x16`. */
export function linkText(link: LinkWidth): string {
  return `Gen${link.generation} x${link.lanes}`;
}

/** The interface's uppercase protocol, generation and lane count, or the device type if it has no interface. */
export function interfaceText(device: Device): string {
  return device.interface ? `${device.interface.protocol.toUpperCase()} ${linkText(device.interface)}` : device.type;
}

/** The blocks of `row`, each `px` pixels wide per unit of its width and coloured by `colourOf`. */
function blocks(row: Block[], px: number, colourOf: (block: Block) => string): string {
  return row
    .map((block) => `<span class="blk ${block.mark ?? ""}" style="width:${block.width * px}px;background:${colourOf(block)}"></span>`)
    .join("");
}

/** A labelled bar: `label` before the blocks `bar`, and `text` after them as text. */
function barRow(label: string, bar: string, text: string): string {
  return `<div class="bar-row"><span class="bar-label">${label}</span><span class="bar">${bar}</span><span class="bar-text mono">${escape(text)}</span></div>`;
}

/**
 * Shows the socket's device or empty state and any available offers and link.
 * Shows the device's needs only when the socket has an offer.
 * Flags the socket with the first matching diagnostic's severity and marks it
 * when it can take the selected part.
 */
function socketHtml(id: string, socket: Socket, context: BracketContext, scale: Scale): string {
  const { entries, report, selected } = context;
  const device = socket.device === null ? null : entries[socket.device];
  const name = device?.kind === "device" ? device.name : socket.device;
  const tint = socket.device === null ? "var(--supply)" : colour(socket.device);
  const bars = socketBars(socket.needs, socket.offers);
  const rows = [
    bars.needs ? barRow("needs", blocks(bars.needs, scale.gbps, () => tint), linkText(socket.needs!)) : "",
    bars.offers ? barRow("offers", blocks(bars.offers, scale.gbps, () => "var(--supply)"), linkText(socket.offers!)) : "",
  ].join("");
  const finding = report?.diagnostics.find((d) => "socket" in d && d.socket === id);
  const link = report?.links[id];
  const target = takes(entries, selected, socket.category);
  return `<div class="node socket ${socket.disabled ? "disabled" : ""} ${finding ? `flag-${finding.severity}` : ""} ${target ? "target" : ""}" data-socket="${escape(id)}" data-category="${socket.category}">
    <div class="title"><b class="mono">${escape(id)}</b><span class="meta">${socket.category.replace("_", " ")}${socket.slot_index === null ? "" : ` · slot ${socket.slot_index}`}</span></div>
    ${
      name === null
        ? `<div class="device meta">${socket.disabled ? "disabled by a mux" : "empty"}</div>`
        : `<div class="device"><span class="dot" style="background:${tint}"></span>${escape(name)}<button class="remove" type="button" data-remove="${escape(id)}" aria-label="Remove">✕</button></div>`
    }
    ${rows ? `<div class="bars">${rows}</div>` : ""}
    ${link ? `<div class="meta mono">link ${linkText(link)} · ${link.gbps.toFixed(2)} Gbps</div>` : ""}
  </div>`;
}

/** The box of the node at the top of `tree`, by its kind. */
function nodeHtml(tree: TreeNode, context: BracketContext, scale: Scale): string {
  const { id, node } = tree;
  switch (node.kind) {
    case "socket":
      return socketHtml(id, node, context, scale);
    case "root": {
      const bars = rootBars(node.demanded, node.supplied);
      return `<div class="node root"><div class="title"><b class="mono">${escape(id)}</b><span class="meta">Gen${node.generation}</span></div>
        <div class="bars">
          ${barRow("needs", blocks(bars.needs, scale.lane, () => "var(--accent)"), `${node.demanded} lanes`)}
          ${barRow("gives", blocks(bars.gives, scale.lane, () => "var(--supply)"), `${node.supplied} lanes`)}
        </div></div>`;
    }
    case "mux":
      return `<div class="node mux"><div class="title"><b class="mono">${escape(id)}</b><span class="meta">mux</span></div>
        <div class="meta">${node.mode === null ? "no mode holds" : `mode ${node.mode + 1}`}</div></div>`;
    case "bridge":
      return `<div class="node"><div class="title"><b class="mono">${escape(id)}</b><span class="meta">bridge</span></div>
        <div class="meta">demands ${node.lanes} lanes</div></div>`;
    case "controller":
      return `<div class="node"><div class="title"><b class="mono">${escape(id)}</b><span class="meta">controller</span></div></div>`;
  }
}

/** The node at the top of `tree` with its children below it, wired as a branch. */
function branchHtml(tree: TreeNode, context: BracketContext, scale: Scale): string {
  const live = tree.node.kind === "socket" && tree.node.device !== null;
  const kids = tree.children.length
    ? `<div class="kids">${tree.children.map((child) => branchHtml(child, context, scale)).join("")}</div>`
    : "";
  return `<div class="branch ${live ? "live" : ""}"><span class="wire"></span>${nodeHtml(tree, context, scale)}${kids}</div>`;
}

/** Pixels per Gbps and per lane that draw the longest socket bar and the longest root bar `BAR_PX` wide. */
function boardScale(nodes: LayoutNode[]): Scale {
  const links = nodes.flatMap((node) => (node.kind === "socket" ? [node.needs, node.offers] : []));
  const roots = nodes.flatMap((node) => (node.kind === "root" ? [node.demanded, node.supplied] : []));
  return {
    gbps: scaleFor(links.flatMap((link) => (link === null ? [] : [linkGbps(link)])), BAR_PX),
    lane: scaleFor(roots, BAR_PX),
  };
}

/** The bracket of the board laid out as `nodes`, or a prompt to load a board when there is none. */
export function bracketHtml(nodes: Record<string, LayoutNode> | null, context: BracketContext): string {
  if (nodes === null) return `<p class="empty">Load a board to start.</p>`;
  const { roots, unknown } = bracket(nodes);
  const scale = boardScale(Object.values(nodes));
  const groups = roots.map(
    (root) => `<div class="group"><div class="tree">${nodeHtml(root, context, scale)}${
      root.children.length ? `<div class="kids">${root.children.map((c) => branchHtml(c, context, scale)).join("")}</div>` : ""
    }</div></div>`,
  );
  if (unknown.length) {
    groups.push(
      `<div class="group"><p class="group-title">Upstream not stated</p><div class="loose">${unknown
        .map((tree) => nodeHtml(tree, context, scale))
        .join("")}</div></div>`,
    );
  }
  return groups.join("");
}

/** The noun for `count` positions. */
function noun(count: number): string {
  return count === 1 ? "position" : "positions";
}

/**
 * The body of `card` over the rows of the plan whose first position is `first`, with the positions it
 * takes and a mark for each slot of `under`, the empty slots marked in it. Where the body is too short for
 * the words, the page shows the number and the sign alone.
 */
function planCardHtml(card: PlanCard, first: number, under: { id: string; position: number }[]): string {
  const edges = Array.from({ length: card.thickness - 1 }, (_, edge) => `<span class="plan-edge" style="grid-row:${edge + 1}"></span>`);
  const marks = under.map(
    ({ id, position }) => `<span class="plan-under mono" data-plan-under="${escape(id)}" style="grid-row:${position - card.position + 1}"><span>✕</span> <span>${escape(id)}</span></span>`,
  );
  return `<div class="plan-card" data-plan-card="${escape(card.socket)}" style="grid-row:${card.position - first + 1} / span ${card.thickness};width:${card.share * 100}%;--body:${bodyColour(card.device)}">${edges.join("")}<span class="plan-takes"><b>${card.thickness}</b> <span>${noun(card.thickness)}</span></span>${marks.join("")}</div>`;
}

/** The name and the length of `card`, for the row of its first position. */
function planLabelHtml(card: PlanCard, entries: Record<string, CatalogEntry>): string {
  const device = entries[card.device];
  const name = device?.kind === "device" ? device.name : card.device;
  return `<div data-plan-label="${escape(card.socket)}"><span>${escape(name)}</span> <span class="mono">${card.length_mm} mm</span></div>`;
}

/** The plan of the PCIe slots of the board laid out as `nodes`, with the cards in them, under a heading that says whether it is `open`; empty when there is no board or no PCIe slot. */
export function planHtml(nodes: Record<string, LayoutNode> | null, entries: Record<string, CatalogEntry>, open: boolean): string {
  const { rows, cards, coveredBy, front, free } = plan(nodes ?? {});
  if (rows.length === 0) return "";
  const first = rows[0]!.position;
  const taken = new Set(cards.map((card) => card.socket));
  const lines = rows.map(({ position, slots }, at) => {
    const row = `style="grid-row:${at + 1}"`;
    const labels = cards.filter((card) => card.position === position).map((card) => planLabelHtml(card, entries));
    const covers = [...new Set(slots.flatMap((id) => (Object.hasOwn(coveredBy, id) ? [coveredBy[id]!] : [])))];
    const covered = covers.map((id) => `<div class="covered">Covered by card in ${escape(id)}</div>`);
    const room = free.filter((run) => run.position === position).map((run) => `<div>Free: ${run.positions} ${noun(run.positions)}</div>`);
    const open = slots.some((id) => !taken.has(id) && !Object.hasOwn(coveredBy, id));
    return `<div class="plan-position" data-plan-position="${position}" ${row}>${slots.map((id) => `<b class="mono">${escape(id)}</b> `).join("")}<span class="meta mono">${position}</span></div><div class="plan-row ${open ? "slot" : ""}" ${row}></div><div class="plan-note" data-plan-note="${position}" ${row}>${[...labels, ...covered, ...room].join("")}</div>`;
  });
  const under = (card: PlanCard) =>
    rows.flatMap(({ position, slots }) => slots.filter((id) => Object.hasOwn(front, id) && front[id] === card.socket).map((id) => ({ id, position })));
  const gaps = free.map((run) => `<div class="plan-free" data-plan-free="${run.position}" style="grid-row:${run.position - first + 1} / span ${run.positions}"></div>`);
  return `<section class="group plan" aria-label="PCIe slot plan"><h3 class="group-title"><button class="fold" type="button" data-fold="plan" aria-expanded="${open}" aria-controls="plan">PCIe slot plan<svg class="fold-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg></button></h3>
    <div id="plan"><div class="plan-grid">${lines.join("")}${gaps.join("")}${cards.map((card) => planCardHtml(card, first, under(card))).join("")}</div>
    <p class="meta">Only PCIe slots and cards are shown. Distances between slots are not to scale. A card's thickness is the whole number of positions its file gives.</p></div></section>`;
}

/** The diagnostics of `report`, or a line saying there are none. */
export function diagnosticsHtml(report: Report | null): string {
  return report === null || report.diagnostics.length === 0
    ? `<p class="empty">No diagnostics.</p>`
    : report.diagnostics
        .map((d) => `<div class="diag"><span class="sev ${d.severity}">${d.severity}</span><span>${escape(d.message)}<code>${d.code}</code></span></div>`)
        .join("");
}

/** The links of `report` as a table, or a line saying there are none. */
export function linksHtml(report: Report | null): string {
  const rows = Object.entries(report?.links ?? {})
    .map(([socket, link]) => `<tr><td class="mono">${escape(socket)}</td><td class="mono">${linkText(link!)} · ${link!.gbps.toFixed(2)} Gbps</td></tr>`)
    .join("");
  return rows ? `<table>${rows}</table>` : `<span class="meta">No links.</span>`;
}

/** The notice offering the steps for publishing the rig just loaded or exported. */
export const PUBLISH_OFFER = { publish: true } as const;

/** A notice: a message, or the offer to show the steps for publishing a rig. */
export type Notice = string | typeof PUBLISH_OFFER;

/** Each of `notices` as a toast. */
export function noticesHtml(notices: Notice[]): string {
  return notices
    .map((n) =>
      typeof n === "string"
        ? `<div class="notice">${escape(n)}</div>`
        : `<div class="notice offer">Others can open this rig once it is on GitHub. <button type="button" class="button" data-publish>How to publish it</button></div>`,
    )
    .join("");
}
