import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { layout } from "./mblint";
import { initSync } from "./wasm/mblint_wasm";
import { rigToml } from "./rig";

const median = (run: () => unknown) => {
  const times = Array.from({ length: 15 }, () => { const start = performance.now(); run(); return performance.now() - start; });
  return times.sort((a, b) => a - b)[7]!.toFixed(2);
};

it("prints the time of laying a named board out", () => {
  initSync({ module: readFileSync(join(import.meta.dirname, "wasm/mblint_wasm_bg.wasm")) });
  const data = join(import.meta.dirname, "../../data");
  const texts = readdirSync(data, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".toml")).map((f) => [f.replaceAll("\\", "/"), readFileSync(join(data, f), "utf8")] as const);
  const [path, board] = texts.filter(([f]) => f.startsWith("boards/")).sort((a, b) => b[1].length - a[1].length)[0]!;
  const rig = { "local/rig.toml": rigToml(path, {}) };
  const lines = [0, 250, 500, 1000, 2000].map((f) => {
    const files = { ...Object.fromEntries(texts), ...Object.fromEntries(Array.from({ length: f }, (_, i) => [`devices/x${i}.toml`, texts[i % texts.length]![1]])) };
    const chars = Object.values(files).reduce((sum, text) => sum + text.length, 0);
    return `${Object.keys(files).length} files, ${chars} characters: all files ${median(() => layout({ ...files, ...rig }, "local/rig.toml"))} ms, the board alone ${median(() => layout({ [path]: files[path]!, ...rig }, "local/rig.toml"))} ms`;
  });
  expect(`largest board ${path}, ${board.length} characters\n${lines.join("\n")}`).toBe("");
});
