import { describe, expect, it } from "vitest";
import { escape } from "./escape";
import type { CatalogEntry } from "./report/CatalogEntry";
import type { LayoutNode } from "./report/LayoutNode";
import type { Report } from "./report/Report";
import { bracketHtml, diagnosticsHtml, editable, linksHtml, noticesHtml } from "./view";

const MARKUP = `<img id="injected" src='x'>&`;
const AS_TEXT = escape(MARKUP);

/** How many times `html` holds `part`. */
function count(html: string, part: string): number {
  return html.split(part).length - 1;
}

/** A report holding `diagnostics` and `links`, with nothing else the view reads. */
function reportOf(diagnostics: unknown[], links: Record<string, unknown>): Report {
  return { status: "error", diagnostics, links } as unknown as Report;
}

describe("text from a loaded file", () => {
  it("is written as text in the control that opens a file, in its path and in its title", () => {
    const html = editable("", `github/acme/rigs/${MARKUP}`, null);

    expect(html).not.toContain(MARKUP);
    expect(count(html, AS_TEXT)).toBe(2);
  });

  it("is written as text in a notice", () => {
    const html = noticesHtml([`${MARKUP}: not loaded`]);

    expect(html).not.toContain(MARKUP);
    expect(count(html, AS_TEXT)).toBe(1);
  });

  it("is written as text in a diagnostic's message and in a link's socket", () => {
    const report = reportOf(
      [{ pass: "lanes", severity: "error", code: "x", message: `${MARKUP} has no lanes` }],
      { [MARKUP]: { generation: 4, lanes: 4, gbps: 31.5 } },
    );

    expect(diagnosticsHtml(report)).not.toContain(MARKUP);
    expect(count(diagnosticsHtml(report), AS_TEXT)).toBe(1);
    expect(linksHtml(report)).not.toContain(MARKUP);
    expect(count(linksHtml(report), AS_TEXT)).toBe(1);
  });

  it("is written as text in the bracket: the id of each root, mux, bridge, controller and socket, and the name of an installed device", () => {
    const device = "devices/card.toml";
    const socket = (parent: string, installed: string | null): LayoutNode => ({
      kind: "socket",
      parent,
      category: "pcie_slot",
      slot_index: null,
      device: installed,
      disabled: false,
      offers: null,
      needs: null,
      card: null,
    });
    const nodes: Record<string, LayoutNode> = {
      [`root${MARKUP}`]: { kind: "root", parent: null, generation: 5, supplied: 16, demanded: 0 },
      [`mux${MARKUP}`]: { kind: "mux", parent: `root${MARKUP}`, mode: null },
      [`bridge${MARKUP}`]: { kind: "bridge", parent: `root${MARKUP}`, lanes: 4 },
      [`controller${MARKUP}`]: { kind: "controller", parent: `root${MARKUP}` },
      [`socket${MARKUP}`]: socket(`root${MARKUP}`, device),
      [`loose${MARKUP}`]: socket("unknown", `devices/${MARKUP}`),
    };
    const entries: Record<string, CatalogEntry> = {
      [device]: { kind: "device", name: MARKUP, type: "card", interface: null, socket_category: "pcie_slot" },
    };

    const html = bracketHtml(nodes, { entries, report: null, selected: null });

    expect(html).not.toContain(MARKUP);
    expect(count(html, `root${AS_TEXT}`)).toBe(1);
    expect(count(html, `mux${AS_TEXT}`)).toBe(1);
    expect(count(html, `bridge${AS_TEXT}`)).toBe(1);
    expect(count(html, `controller${AS_TEXT}`)).toBe(1);
    expect(count(html, `socket${AS_TEXT}`)).toBe(3);
    expect(count(html, `loose${AS_TEXT}`)).toBe(3);
    expect(count(html, `>${AS_TEXT}<`)).toBe(1);
    expect(count(html, `devices/${AS_TEXT}`)).toBe(1);
  });
});
