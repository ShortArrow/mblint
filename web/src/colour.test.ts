import { describe, expect, it } from "vitest";
import { bodyColour, colour } from "./colour";

/** The hue, in degrees, of a colour written `hsl(<hue> ...)`. */
const hue = (written: string) => Number(/^hsl\((\d+)/.exec(written)![1]);

/** The WCAG contrast of white on a colour written `hsl(<hue> <saturation>% <lightness>%)`. */
function whiteOn(written: string): number {
  const [h, s, l] = written.match(/[\d.]+/g)!.map(Number) as [number, number, number];
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 1.05 / (0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4) + 0.05);
}

describe("bodyColour", () => {
  const paths = Array.from({ length: 6000 }, (_, i) => `devices/card_${i}.toml`);

  it("has the hue that marks the part elsewhere", () => {
    for (const path of paths) expect(hue(bodyColour(path)), path).toBe(hue(colour(path)));
  });

  it("is dark enough for white text at 7:1 in every hue", () => {
    expect(new Set(paths.map((path) => hue(colour(path)))).size).toBe(360);
    for (const path of paths) expect(whiteOn(bodyColour(path)), path).toBeGreaterThanOrEqual(7);
  });
});
