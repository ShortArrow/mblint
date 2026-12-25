import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = import.meta.dirname;

/** The top-level functions in the source `text` with no docstring ending on the line before them, as `line: declaration`. */
function undocumented(text: string): string[] {
  const lines = text.split("\n");
  return lines.flatMap((line, index) => {
    if (!/^(export )?(async )?function /.test(line)) return [];
    const before = lines
      .slice(0, index)
      .reverse()
      .find((l) => l.trim() !== "");
    return before?.trim().endsWith("*/") ? [] : [`${index + 1}: ${line}`];
  });
}

describe("the simulator's sources", () => {
  it("give every top-level function a docstring", () => {
    const sources = readdirSync(src).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"));
    const missing = sources.flatMap((name) => undocumented(readFileSync(join(src, name), "utf8")).map((at) => `${name}:${at}`));
    expect(missing).toEqual([]);
  });

  it("find a function whose docstring is missing", () => {
    expect(undocumented("const a = 1;\n\nfunction b(): void {}\n")).toEqual(["3: function b(): void {}"]);
    expect(undocumented("/** Does b. */\nexport function b(): void {}\n")).toEqual([]);
  });
});
