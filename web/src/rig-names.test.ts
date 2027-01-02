import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "./report/CatalogEntry";
import type { LayoutNode } from "./report/LayoutNode";
import type { SocketCategory } from "./report/SocketCategory";
import { rigNames } from "./rig-names";

describe("rigNames", () => {
  const card = { kind: "device", name: "Card", type: "card", interface: null, socket_category: "pcie_slot" } as const;
  const known = { kind: "board", vendor: "V", model: "M" } as const;
  const entries: Record<string, CatalogEntry> = {
    "boards/a.toml": known,
    "devices/c.toml": card,
    "github/o/r/boards/b.toml": known,
    "github/o/r/devices/c.toml": card,
    "local/bad.toml": { kind: "invalid", message: "" },
    "local/drive.toml": { ...card, type: "m2_module", socket_category: "m2_slot" },
  };
  const socket = (category: SocketCategory): LayoutNode => ({ kind: "socket", parent: "cpu", category, slot_index: null, device: null, disabled: false, offers: null, needs: null, card: null });
  const nodes: Record<string, LayoutNode> = { cpu: { kind: "root", parent: null, generation: 5, supplied: 16, demanded: 0 }, S1: socket("pcie_slot"), M1: socket("m2_slot"), T1: socket("sata_port") };

  it("names the boards, and for each socket the devices it takes, by their paths", () => {
    expect(rigNames(entries, nodes, "")).toEqual({
      boards: ["boards/a.toml", "github/o/r/boards/b.toml"],
      sockets: { S1: ["devices/c.toml", "github/o/r/devices/c.toml"], M1: ["local/drive.toml"], T1: [] },
    });
  });

  it("names a file of the rig's own repository without its prefix, and leaves out a path that would then mean another file", () => {
    expect(rigNames(entries, nodes, "github/o/r/")).toEqual({
      boards: ["boards/a.toml", "boards/b.toml"],
      sockets: { S1: ["devices/c.toml"], M1: ["local/drive.toml"], T1: [] },
    });
  });

  it("names no socket while there is no board", () => {
    expect(rigNames(entries, null, "").sockets).toEqual({});
  });
});
