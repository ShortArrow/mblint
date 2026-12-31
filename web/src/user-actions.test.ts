import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const docs = join(import.meta.dirname, "../../docs");

interface Row {
  id: string;
  tests: string[];
}

/** The rows of the action table in the document `name`, by the test file that each section names. */
function table(name: string): Map<string, Row[]> {
  const sections = readFileSync(join(docs, name), "utf8").split(/^## /m).slice(1);
  const found = new Map(
    sections.map((section) => {
      const file = /\]\(\.\.\/(web\/e2e\/[\w.-]+\.e2e\.ts)\)/.exec(section)?.[1];
      if (file === undefined) throw new Error(`${name}: the section "${section.split("\n")[0]}" names no test file`);
      const rows = section.split("\n").filter((line) => /^\|(?! id \|| --- )/.test(line));
      return [file, rows.map(row)];
    }),
  );
  if (found.size !== sections.length) throw new Error(`${name}: two sections name the same test file`);
  return found;
}

/** The id and the tests named by one line of the table. */
function row(line: string): Row {
  const cells = line.split(" | ");
  return { id: cells[0]!.replace("| ", ""), tests: [...cells.at(-1)!.matchAll(/`([^`]+)`/g)].map((match) => match[1]!) };
}

/** The titles of the tests in the file at `path`, which are each a plain string. */
function titles(path: string): string[] {
  const source = readFileSync(join(docs, "..", path), "utf8");
  const found = [...source.matchAll(/^\s*test\(\s*"([^"\\]+)"/gm)].map((match) => match[1]!);
  const calls = [...source.matchAll(/^\s*test(\.(only|skip|fixme|fail))?\(/gm)].length;
  if (found.length !== calls) throw new Error(`${path}: ${calls} tests, of which ${found.length} have a title that can be read`);
  return found;
}

describe("the table of user actions", () => {
  const sections = [...table("user-actions.md")];

  it("holds at least one section", () => {
    expect(sections.length).toBeGreaterThan(0);
  });

  it.each(sections)("names in every row a test of %s, and has a row for every test there", (file, rows) => {
    expect(rows.filter(({ tests }) => tests.length === 0).map(({ id }) => id)).toEqual([]);
    expect([...new Set(rows.flatMap(({ tests }) => tests))].sort()).toEqual(titles(file).sort());
  });

  it("gives each row an id of its own", () => {
    const ids = sections.flatMap(([, rows]) => rows.map(({ id }) => id));
    expect(ids).toEqual([...new Set(ids)]);
  });

  it("has the same rows and tests in Japanese", () => {
    expect([...table("user-actions.jp.md")]).toEqual(sections);
  });
});
