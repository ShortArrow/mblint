import { describe, expect, it } from "vitest";
import { plan } from "./plan";
import type { LayoutNode } from "./report/LayoutNode";

/** A PCIe slot at `slot_index` with a card of `size`, `[positions, millimetres]`, or empty. */
const slot = (slot_index: number, size?: [number, number]): LayoutNode => ({
  kind: "socket",
  parent: "cpu",
  category: "pcie_slot",
  slot_index,
  device: size === undefined ? null : "devices/card.toml",
  disabled: false,
  offers: null,
  needs: null,
  card: size === undefined ? null : { thickness_slots: size[0], length_mm: size[1] },
});

describe("plan", () => {
  it("gives a row to every position from the first slot to the last, and names the slots at each", () => {
    expect(plan({ low: slot(5), high: slot(2) }).rows).toEqual([
      { position: 2, slots: ["high"] },
      { position: 3, slots: [] },
      { position: 4, slots: [] },
      { position: 5, slots: ["low"] },
    ]);
  });

  it("goes on to the last position a card covers", () => {
    expect(plan({ only: slot(6, [3, 300]) }).rows.map((row) => row.position)).toEqual([6, 7, 8]);
  });

  it("gives each card its first position, its thickness and its share of the longest card's length", () => {
    expect(plan({ a: slot(1, [2, 300]), b: slot(4, [1, 150]) }).cards).toEqual([
      { socket: "a", device: "devices/card.toml", position: 1, thickness: 2, length_mm: 300, share: 1 },
      { socket: "b", device: "devices/card.toml", position: 4, thickness: 1, length_mm: 150, share: 0.5 },
    ]);
  });

  it("names the card over each slot that another slot's card covers, whether or not a device is in it", () => {
    expect(plan({ a: slot(1, [3, 300]), b: slot(2), c: slot(3, [1, 150]), d: slot(4) }).coveredBy).toEqual({ b: "a", c: "a" });
  });

  it("names the card in the lowest position when two cards cover one slot", () => {
    expect(plan({ z: slot(1, [3, 300]), b: slot(2, [2, 300]), c: slot(3) }).coveredBy).toEqual({ b: "z", c: "z" });
  });

  it("names, for each empty slot under a card, the card in the highest position over it", () => {
    expect(plan({ a: slot(1, [5, 300]), b: slot(2, [2, 300]), c: slot(3), d: slot(4), e: slot(6) }).front).toEqual({ c: "b", d: "a" });
  });

  it("names each run of positions no card takes, by its first position and its length", () => {
    expect(plan({ a: slot(1, [2, 300]), b: slot(3), c: slot(5, [1, 150]), d: slot(6) }).free).toEqual([
      { position: 3, positions: 2 },
      { position: 6, positions: 1 },
    ]);
  });

  it("has no row for a board without a PCIe slot", () => {
    expect(plan({ cpu: { kind: "root", parent: null, generation: 5, supplied: 16, demanded: 0 } })).toEqual({
      rows: [],
      cards: [],
      coveredBy: {},
      free: [],
      front: {},
    });
  });

  it("draws a card whose length is 0 with no length", () => {
    expect(plan({ a: slot(1, [1, 0]) }).cards[0]!.share).toBe(0);
  });
});
