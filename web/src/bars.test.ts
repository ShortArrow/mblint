import { describe, expect, it } from "vitest";
import { LANE_GBPS, linkGbps, rootBars, scaleFor, socketBars } from "./bars";

const widths = (blocks: { width: number }[]) => blocks.map((b) => b.width);
const marks = (blocks: { mark: string | null }[]) => blocks.map((b) => b.mark);

describe("socketBars", () => {
  it("gives one block per lane, as wide as a lane of its generation", () => {
    const bars = socketBars({ generation: 4, lanes: 2 }, { generation: 5, lanes: 1 });

    expect(widths(bars.needs!)).toEqual([LANE_GBPS[4], LANE_GBPS[4]]);
    expect(widths(bars.offers!)).toEqual([LANE_GBPS[5]]);
  });

  it("marks what the device needs beyond what the socket offers as a shortfall", () => {
    const bars = socketBars({ generation: 5, lanes: 8 }, { generation: 4, lanes: 4 });

    expect(marks(bars.needs!)).toEqual([null, null, "short", "short", "short", "short", "short", "short"]);
    expect(marks(bars.offers!)).toEqual([null, null, null, null]);
  });

  it("marks what the socket offers beyond what the device needs as spare", () => {
    const bars = socketBars({ generation: 2, lanes: 4 }, { generation: 5, lanes: 2 });

    expect(marks(bars.needs!)).toEqual([null, null, null, null]);
    expect(marks(bars.offers!)).toEqual([null, "spare"]);
  });

  it("shows only what an empty socket offers, all spare", () => {
    const bars = socketBars(null, { generation: 4, lanes: 2 });

    expect(bars.needs).toBeNull();
    expect(marks(bars.offers!)).toEqual(["spare", "spare"]);
  });

  it("shows no bars for a socket that offers nothing", () => {
    expect(socketBars({ generation: 4, lanes: 4 }, null)).toEqual({ needs: null, offers: null });
  });
});

describe("rootBars", () => {
  it("marks demanded lanes beyond the supply as an overcommit and unused supply as spare", () => {
    const over = rootBars(6, 4);
    const under = rootBars(2, 4);

    expect(marks(over.needs)).toEqual([null, null, null, null, "over", "over"]);
    expect(marks(over.gives)).toEqual([null, null, null, null]);
    expect(marks(under.gives)).toEqual([null, null, "spare", "spare"]);
    expect(widths(under.needs)).toEqual([1, 1]);
  });
});

describe("bars of more than 64 lanes", () => {
  const total = (blocks: { width: number }[]) => blocks.reduce((sum, b) => sum + b.width, 0);

  it("draws a socket bar as the lanes before its marking and the lanes beyond", () => {
    const bars = socketBars({ generation: 5, lanes: 4_000_000_000 }, { generation: 5, lanes: 4 });

    expect(marks(bars.needs!)).toEqual([null, "short"]);
    expect(widths(bars.needs!)[0]).toBeCloseTo(LANE_GBPS[5]! * 4);
    expect(total(bars.needs!)).toBeCloseTo(LANE_GBPS[5]! * 4_000_000_000);
    expect(marks(bars.offers!)).toEqual([null, null, null, null]);
  });

  it("draws a root bar as the lanes within the supply and the overcommit", () => {
    const bars = rootBars(4_000_000_000, 24);

    expect(bars.needs).toEqual([
      { width: 24, mark: null },
      { width: 4_000_000_000 - 24, mark: "over" },
    ]);
    expect(bars.gives).toHaveLength(24);
  });

  it("draws a bar wholly on one side of its marking as one block", () => {
    expect(rootBars(100, 200).needs).toEqual([{ width: 100, mark: null }]);
    expect(socketBars(null, { generation: 4, lanes: 100 }).offers).toEqual([{ width: LANE_GBPS[4]! * 100, mark: "spare" }]);
  });

  it("still draws 64 lanes one block per lane", () => {
    expect(rootBars(64, 0).needs).toHaveLength(64);
    expect(socketBars({ generation: 4, lanes: 64 }, { generation: 4, lanes: 64 }).offers).toHaveLength(64);
  });
});

describe("scaleFor", () => {
  it("rates a link as its lanes at the rate of a lane of its generation", () => {
    expect(linkGbps({ generation: 5, lanes: 16 })).toBe(LANE_GBPS[5]! * 16);
  });

  it("rates a link of a generation with no lane rate as 0", () => {
    expect(linkGbps({ generation: 99, lanes: 4 })).toBe(0);
  });

  it("scales the longest length to the width", () => {
    expect(scaleFor([10, 40, 20], 200)).toBe(5);
  });

  it("is zero when there is nothing to draw", () => {
    expect(scaleFor([], 200)).toBe(0);
    expect(scaleFor([0], 200)).toBe(0);
  });
});
