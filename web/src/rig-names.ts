import { resolvePath, spell } from "./load";
import type { CatalogEntry } from "./report/CatalogEntry";
import type { LayoutNode } from "./report/LayoutNode";
import { takes } from "./rig";

/** What a rig's text may name: the paths of the boards, and for each socket of its board the paths of the devices it takes. */
export type RigNames = { boards: string[]; sockets: Record<string, string[]> };

/**
 * What a rig from the repository whose prefix is `root` may name of the files `entries`, on the board
 * laid out as `nodes`, or null while it names none. A path is written as `spell` writes it, and left
 * out when the rig would mean another file by it.
 */
export function rigNames(entries: Record<string, CatalogEntry>, nodes: Record<string, LayoutNode> | null, root: string): RigNames {
  const named = Object.keys(entries).filter((path) => resolvePath(spell(path, root), entries, root) === path);
  const sockets = Object.entries(nodes ?? {}).flatMap(([id, node]) =>
    node.kind === "socket" ? [[id, named.filter((path) => takes(entries, path, node.category)).map((path) => spell(path, root))]] : [],
  );
  return {
    boards: named.filter((path) => entries[path]!.kind === "board").map((path) => spell(path, root)),
    sockets: Object.fromEntries(sockets),
  };
}
