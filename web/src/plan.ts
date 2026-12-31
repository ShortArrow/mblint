import type { LayoutNode } from "./report/LayoutNode";

/** A bracket position with the ids of the PCIe slots at it. */
export type PlanRow = { position: number; slots: string[] };

/** A card over the positions from `position` on; `share` is its length over that of the longest card. */
export type PlanCard = { socket: string; device: string; position: number; thickness: number; length_mm: number; share: number };

/** The PCIe slots of a board by position, the cards in them, and for each slot under another slot's card the slot of that card. */
export type Plan = { rows: PlanRow[]; cards: PlanCard[]; coveredBy: Record<string, string> };

/**
 * The plan of the PCIe slots in `layout`. The rows run from the first slot to the last position a
 * slot or a card takes, without a gap. A board without a PCIe slot has no rows.
 */
export function plan(layout: Record<string, LayoutNode>): Plan {
  const slots = Object.entries(layout)
    .flatMap(([id, node]) =>
      node.kind === "socket" && node.slot_index !== null ? [{ id, position: node.slot_index, device: node.device, card: node.card }] : [],
    )
    .sort((a, b) => a.position - b.position);
  const sized = slots.flatMap(({ id, position, device, card }) =>
    device === null || card === null ? [] : [{ socket: id, device, position, thickness: card.thickness_slots, length_mm: card.length_mm }],
  );
  const longest = Math.max(1, ...sized.map((card) => card.length_mm));
  const first = slots[0]?.position ?? 0;
  const end = Math.max(first, ...slots.map((slot) => slot.position + 1), ...sized.map((card) => card.position + card.thickness));
  return {
    rows: Array.from({ length: end - first }, (_, row) => ({
      position: first + row,
      slots: slots.filter((slot) => slot.position === first + row).map((slot) => slot.id),
    })),
    cards: sized.map((card) => ({ ...card, share: card.length_mm / longest })),
    coveredBy: Object.fromEntries(
      slots.flatMap(({ id, position }) => {
        const over = sized.find((card) => card.position < position && position < card.position + card.thickness);
        return over === undefined ? [] : [[id, over.socket]];
      }),
    ),
  };
}
