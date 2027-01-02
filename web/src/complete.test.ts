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

  it("offers in well under a second beside a line that opens a bracket and goes on with spaces", () => {
    const doc = `note = """\n[${" ".repeat(3000)}\n"""\nve|`;
    const start = performance.now();

    expect(offered(board, doc)).toContain("vendor");
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("reads a table header with spaces, a comment and a bracket inside a quoted name", () => {
    expect(offered(board, '  [ nodes . "A]B" ]  # wide\ntype = "root"\n|')).toContain("lanes");
  });

  it("reads a table header whose quoted name holds an escaped quote", () => {
    expect(offered(board, '[nodes.x]\ntype = "root"\n[nodes."a\\"b"]\n|')).toContain("type");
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

  describe("in a mode of a mux", () => {
    const text = (mode: string) =>
      [
        '[nodes.root_cpu]\ntype = "root"',
        '[nodes.mux_a]\ntype = "mux"\nparent = "root_cpu"',
        `[[nodes.mux_a.modes]]\n${mode}`,
        '[nodes.bridge_a]\ntype = "bridge"\nparent = "mux_a"',
        '[nodes.PCIE1]\ntype = "socket"\ncategory = "pcie_slot"\nparent = "mux_a"',
        '[nodes.M2_1]\ntype = "socket"\ncategory = "m2_slot"\nparent = "root_cpu"',
      ].join("\n\n");

    it("offers the sockets the file defines for the socket of when and for disables", () => {
      expect(offered(board, text('when = { socket = "|", is = "empty" }'))).toEqual(['"PCIE1"', '"M2_1"']);
      expect(offered(board, text('when = { is = "empty", socket = |'))).toEqual(['"PCIE1"', '"M2_1"']);
      expect(offered(board, text('disables = ["PCIE1", "|'))).toEqual(['"PCIE1"', '"M2_1"']);
    });

    it("offers for a key of allocate the sockets and bridges under the mux that are not yet written", () => {
      expect(offered(board, text("allocate = { |"))).toEqual(["bridge_a", "PCIE1"]);
      expect(offered(board, text("allocate = { PCIE1 = 8, |"))).toEqual(["bridge_a"]);
      expect(offered(board, text("allocate = { br| = 4, PCIE1 = 8 }"))).toEqual(["bridge_a"]);
    });

    it("offers no root and no mux for a key of allocate, even one under the mux", () => {
      const doc = `${text("allocate = { |")}\n\n[nodes.mux_b]\ntype = "mux"\nparent = "mux_a"\n\n[nodes.root_b]\ntype = "root"\nparent = "mux_a"`;

      expect(offered(board, doc)).toEqual(["bridge_a", "PCIE1"]);
    });

    it("quotes an offered key that holds a parenthesis", () => {
      const doc = text("allocate = { |").replaceAll("PCIE1", "x").replace("[nodes.x]", '[nodes."PCIEX16(G5)"]');

      expect(offered(board, doc)).toEqual(["bridge_a", '"PCIEX16(G5)"']);
      expect(offered(board, doc.replace("{ |", '{ "PC|'))).toEqual(['"bridge_a"', '"PCIEX16(G5)"']);
    });

    it("offers the keys and the listed values inside braces", () => {
      expect(offered(board, text('when = { socket = "PCIE1", |'))).toEqual(["is", "protocol"]);
      expect(offered(board, text('when = { socket = "PCIE1", is = "|" }'))).toEqual(['"empty"', '"occupied"']);
    });

    it("offers nothing after the closing brace, in a comment behind it, nor for a number", () => {
      expect(offered(board, text('when = { socket = "PCIE1", is = "empty" }|'))).toEqual([]);
      expect(offered(board, text("allocate = { PCIE1 = 4 } # x, |"))).toEqual([]);
      expect(offered(board, text("allocate = { PCIE1 = |"))).toEqual([]);
    });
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
    expect(offered(board, '[nodes.x]\ntype = "mux"\nmodes = [{ when = { |')).toEqual([]);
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

describe("complete in a rig", () => {
  const names = (path: string) => ({
    boards: ["boards/a.toml", "boards/b.toml"],
    sockets: (path === "boards/a.toml"
      ? { PCIE1: ["devices/gpu.toml", "local/nic.toml"], "PCIEX16(G5)_1": ["devices/gpu.toml"], M2_1: [] }
      : {}) as Record<string, string[]>,
  });
  const HEAD = 'schema_version = "2.0.0"\nname = "r"\nboard = "boards/a.toml"\n\n[bindings]\n';

  /** The labels offered in a rig where `|` stands in `doc`. */
  const inRig = (doc: string) => complete(rig, doc.replace("|", ""), doc.indexOf("|"), names)?.options.map((o) => o.label) ?? [];

  it("offers the boards for the rig's board, and nothing behind a finished one", () => {
    expect(inRig('board = "|')).toEqual(['"boards/a.toml"', '"boards/b.toml"']);
    expect(inRig('board = "boards/a.toml"|')).toEqual([]);
    expect(inRig('name = "|')).toEqual([]);
  });

  it("offers the sockets of the board the text names as keys of the bindings, quoted where TOML needs it", () => {
    expect(inRig(`${HEAD}|`)).toEqual(["PCIE1", '"PCIEX16(G5)_1"', "M2_1"]);
    expect(inRig(`${HEAD}"PC|`)).toEqual(['"PCIE1"', '"PCIEX16(G5)_1"', '"M2_1"']);
    expect(inRig(`${HEAD.replace("a.toml", "b.toml")}|`)).toEqual([]);
  });

  it("leaves out the sockets the rig already binds, with or without quotes", () => {
    expect(inRig(`${HEAD}PCIE1 = "x"\n"PCIEX16(G5)_1" = "y"\n|`)).toEqual(["M2_1"]);
  });

  it("reads the board and the bound sockets in single quotes as well", () => {
    expect(inRig(`board = 'boards/a.toml'\n[bindings]\nPCIE1 = 'x'\n'PCIEX16(G5)_1' = "y"\n|`)).toEqual(["M2_1"]);
    expect(inRig(`board = 'boards/a.toml'\nbindings = { PCIE1 = 'x', | }`)).toEqual(['"PCIEX16(G5)_1"', "M2_1"]);
  });

  it("offers for a socket the devices it takes", () => {
    expect(inRig(`${HEAD}PCIE1 = "|`)).toEqual(['"devices/gpu.toml"', '"local/nic.toml"']);
    expect(inRig(`${HEAD}"PCIEX16(G5)_1" = |`)).toEqual(['"devices/gpu.toml"']);
    expect(inRig(`${HEAD}M2_1 = "|`)).toEqual([]);
    expect(inRig(`${HEAD}"PCIE1.INNER" = "|`)).toEqual([]);
    expect(inRig(`${HEAD}toString = "|`)).toEqual([]);
  });

  it("offers for a socket whose id holds a space the devices it takes", () => {
    const spaced = () => ({ boards: [], sockets: { "SLOT 1": ["devices/gpu.toml"] } });
    const doc = `${HEAD}"SLOT 1" = `;

    expect(complete(rig, doc, doc.length, spaced)?.options.map((o) => o.label)).toEqual(['"devices/gpu.toml"']);
  });

  it("offers the same inside braces on one line", () => {
    const board = 'board = "boards/a.toml"\n';
    expect(inRig(`${board}bindings = { M2_1 = "x", | }`)).toEqual(["PCIE1", '"PCIEX16(G5)_1"']);
    expect(inRig(`${board}bindings = { PCIE1 = "| }`)).toEqual(['"devices/gpu.toml"', '"local/nic.toml"']);
  });
});
