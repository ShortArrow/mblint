import { describe, expect, it } from "vitest";
import { complete, faultPosition, quotedRest } from "./complete";
import board from "./report/board.schema.json";
import device from "./report/device.schema.json";
import rig from "./report/rig.schema.json";

/** The labels `complete` offers where `|` stands in `doc`. */
function offered(schema: object, doc: string): string[] {
  const pos = doc.indexOf("|");
  return complete(schema, doc.replace("|", ""), pos)?.options.map((o) => o.label) ?? [];
}

describe("complete", () => {
  it("offers the keys of the file's top level that are not yet written", () => {
    const keys = offered(board, 'schema_version = "2.0.0"\nve|');

    expect(keys).toEqual(expect.arrayContaining(["vendor", "model", "nodes"]));
    expect(keys).not.toContain("schema_version");
    expect(offered(rig, "|")).toEqual(expect.arrayContaining(["schema_version", "name", "board", "bindings"]));
  });

  it("offers the keys of the kind of node a table declares", () => {
    const keys = offered(board, '[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"\n|');

    expect(keys).toEqual(expect.arrayContaining(["parent", "slot_index", "physical_form_factor", "open_ended"]));
    expect(keys).not.toContain("key");
    expect(keys).not.toContain("upstream_lanes");
  });

  it("offers the keys of an entry in an array of tables", () => {
    expect(offered(board, '[nodes.mux1]\ntype = "mux"\n\n[[nodes.mux1.modes]]\n|')).toEqual(
      expect.arrayContaining(["when", "allocate", "disables"]),
    );
  });

  it("offers the keys of a subtable of the device's type, and after a dotted key", () => {
    expect(offered(device, 'type = "card"\n\n[physical]\n|')).toEqual(
      expect.arrayContaining(["edge", "thickness_slots", "length_mm"]),
    );
    expect(offered(device, 'type = "m2_module"\nphysical.|')).toEqual(expect.arrayContaining(["keys", "form_factor"]));
  });

  it("offers the listed values of a field after =", () => {
    expect(offered(board, "[nodes.x]\ntype = |")).toEqual(['"root"', '"mux"', '"bridge"', '"socket"', '"controller"']);
    expect(offered(board, '[nodes.x]\ntype = "socket"\ncategory = "|')).toEqual(
      expect.arrayContaining(['"pcie_slot"', '"m2_slot"', '"usb_c"']),
    );
    expect(offered(device, 'type = "card"\n[interface]\nprotocol = |')).toContain('"pcie"');
  });

  it("offers the values of an array's items, and true and false for a flag", () => {
    expect(offered(board, '[nodes.m]\ntype = "socket"\ncategory = "m2_slot"\nsupported_protocols = ["pcie", |')).toContain('"sata"');
    expect(offered(board, '[nodes.s]\ntype = "socket"\ncategory = "pcie_slot"\nopen_ended = |')).toEqual(["true", "false"]);
  });

  it("offers as a parent the roots, muxes and bridges the file defines, and not the node itself", () => {
    const text = [
      '[nodes.root_cpu]\ntype = "root"',
      '[nodes.mux_a]\ntype = "mux"\nparent = |',
      '[[nodes.mux_a.modes]]\nwhen = { socket = "PCIE1", is = "empty" }',
      '[nodes.bridge_a]\ntype = "bridge"',
      '[nodes.sata]\ntype = "controller"',
      '[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"',
    ].join("\n\n");

    expect(offered(board, text)).toEqual(['"root_cpu"', '"bridge_a"']);
    expect(offered(board, text.replace("parent = |", "") + "\nparent = |")).toEqual(['"root_cpu"', '"mux_a"', '"bridge_a"']);
  });

  it("offers an unknown parent as well for a USB socket alone", () => {
    const socket = (category: string) =>
      offered(board, `[nodes.root_cpu]\ntype = "root"\n\n[nodes.PORT]\ntype = "socket"\ncategory = "${category}"\nparent = |`);

    expect(socket("usb_c")).toEqual(['"root_cpu"', '"unknown"']);
    expect(socket("usb_a")).toEqual(['"root_cpu"', '"unknown"']);
    expect(socket("sata_port")).toEqual(['"root_cpu"']);
  });

  it("starts the completion at the word being typed", () => {
    const doc = '[nodes.x]\ncategory = "pc';

    expect(complete(board, doc, doc.length)?.from).toBe(doc.length - 3);
  });

  it("offers nothing after a value that is complete", () => {
    expect(offered(board, '[nodes.x]\ncategory = "pcie_slot"|')).toEqual([]);
    expect(offered(board, '[nodes.x]\ncategory = "pcie_slot" |')).toEqual([]);
    expect(offered(board, '[nodes.x]\ncategory = "pcie_slot" # wide, |')).toEqual([]);
    expect(offered(board, '[nodes.m]\ntype = "socket"\ncategory = "m2_slot"\nsupported_protocols = ["pcie"|')).toEqual([]);
    expect(offered(board, '[nodes.m]\ntype = "socket"\ncategory = "m2_slot"\nsupported_protocols = ["pcie", "|')).toContain('"sata"');
  });

  it("offers nothing after a flag that is complete", () => {
    expect(offered(board, '[nodes.s]\ntype = "socket"\ncategory = "pcie_slot"\nopen_ended = true|')).toEqual([]);
    expect(offered(board, '[nodes.s]\ntype = "socket"\ncategory = "pcie_slot"\nopen_ended = tru|')).toEqual(["true", "false"]);
  });

  it("offers the one schema version, in place of what is typed of it, a period included", () => {
    const doc = 'schema_version = "2.';

    expect(complete(rig, doc, doc.length)).toEqual({ from: doc.indexOf('"'), options: [{ label: '"2.0.0"' }] });
    expect(offered(board, "schema_version = |")).toEqual(['"2.0.0"']);
    expect(offered(device, "schema_version = |")).toEqual(['"2.0.0"']);
  });

  it("offers nothing inside a table header, an inline table or a key it does not know", () => {
    expect(offered(board, "[nod|")).toEqual([]);
    expect(offered(board, "[nodes.x]\nwhen = { |")).toEqual([]);
    expect(offered(board, "[nodes.x]\nnot_a_key.|")).toEqual([]);
  });
});

describe("quotedRest", () => {
  it("reaches to the closing quote of the value the cursor stands in", () => {
    expect(quotedRest('"')).toBe(1);
    expect(quotedRest('ie_slot" # wide')).toBe(8);
    expect(quotedRest('", "sata"]')).toBe(1);
    expect(quotedRest('X16(G5)_2", is = "empty" }')).toBe(10);
  });

  it("reaches to the closing quote when a comment behind the value holds a quote", () => {
    expect(quotedRest('slot" # 5" bracket')).toBe(5);
    expect(quotedRest('" # 5" bracket')).toBe(1);
  });

  it("reaches to the closing quote of a quoted key", () => {
    expect(quotedRest('X16(G5)_1" = 8')).toBe(10);
  });

  it("stops at the end of the word when the value has no closing quote", () => {
    expect(quotedRest("")).toBe(0);
    expect(quotedRest("slot # wide")).toBe(4);
    expect(quotedRest(', "sata"]')).toBe(0);
    expect(quotedRest('"sata"]')).toBe(0);
  });
});

describe("faultPosition", () => {
  it("takes the first line and column a message names", () => {
    expect(faultPosition("not a board: TOML parse error at line 3, column 7\n  |\n3 | x\n; at line 9, column 1")).toEqual({
      line: 3,
      column: 7,
    });
  });

  it("is null for a message that only quotes text looking like a position", () => {
    expect(faultPosition('schema_version is "at line 3, column 1"; mblint reads "2.0.0"')).toBeNull();
    expect(faultPosition('schema_version is "not a board: TOML parse error at line 0, column 1"; mblint reads "2.0.0"')).toBeNull();
  });

  it("is null for a message naming no line", () => {
    expect(faultPosition("The text is longer than 1 MiB.")).toBeNull();
  });
});
