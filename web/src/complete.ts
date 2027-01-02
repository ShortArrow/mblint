import type { RigNames } from "./rig-names";

/** The part of a JSON Schema the completion reads. */
type Schema = {
  $ref?: string;
  $defs?: Record<string, Schema>;
  type?: string | string[];
  description?: string;
  properties?: Record<string, Schema>;
  additionalProperties?: Schema | boolean;
  items?: Schema;
  oneOf?: Schema[];
  anyOf?: Schema[];
  allOf?: Schema[];
  const?: unknown;
  enum?: unknown[];
};

/** One completion offered: the text inserted, and the field's description. */
export type Option = { label: string; info?: string };

/** Simple values written in each table, keyed by the table's path joined with `.`. */
type Tables = Map<string, Map<string, string>>;

/** A table header, whose dotted key may hold a bracket only in quotes. No two parts of it match the same text, so a line is read once. */
const HEADER = /^\s*\[\[?((?:"(?:[^"\\]|\\.)*"|'[^']*'|[^\]"'])*)\]\]?\s*(#.*)?$/;
const ASSIGNMENT = /^\s*("[^"]*"|'[^']*'|[\w.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(true|false|-?\d+))/;

/** The segments of a dotted key, each without the quotes around it. */
function segments(key: string): string[] {
  return [...key.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|([^.\s]+)/g)].map((m) => m[1] ?? m[2] ?? m[3]!);
}

/** The key's segments and the simple value that `text` assigns, or null when it assigns none. */
function assignment(text: string): { path: string[]; value: string } | null {
  const found = ASSIGNMENT.exec(text);
  return found && { path: segments(found[1]!), value: found[2] ?? found[3] ?? found[4]! };
}

/** The simple values of every table in `lines`. */
function tables(lines: string[]): Tables {
  const found: Tables = new Map([["", new Map()]]);
  let table = "";
  for (const line of lines) {
    const header = HEADER.exec(line);
    if (header) {
      table = segments(header[1]!).join(".");
      if (!found.has(table)) found.set(table, new Map());
      continue;
    }
    const assigned = assignment(line);
    if (assigned) {
      const key = [table, ...assigned.path.slice(0, -1)].filter(Boolean).join(".");
      if (!found.has(key)) found.set(key, new Map());
      found.get(key)!.set(assigned.path.at(-1)!, assigned.value);
    }
  }
  return found;
}

/** The definition in `root` that `schema` refers to by `$ref`, or undefined when it refers to none. */
function deref(root: Schema, schema: Schema): Schema | undefined {
  return schema.$ref === undefined ? undefined : root.$defs?.[schema.$ref.replace("#/$defs/", "")];
}

/** The constants an alternative fixes for its own keys, such as its `type`. */
function constants(root: Schema, schema: Schema): Map<string, unknown> {
  const own = Object.entries({ ...deref(root, schema)?.properties, ...schema.properties });
  return new Map(own.flatMap(([key, value]) => ("const" in value ? [[key, value.const]] : [])));
}

/**
 * The schemas whose properties hold in a table of `schema` that has the values `fixed`: `schema`,
 * what it refers to, and the alternatives that do not contradict `fixed`, or every alternative
 * when each contradicts it.
 */
function facets(root: Schema, schema: Schema, fixed: Map<string, string>): Schema[] {
  const target = deref(root, schema);
  const alternatives = [...(schema.oneOf ?? []), ...(schema.anyOf ?? [])];
  const fitting = alternatives.filter((alternative) =>
    [...constants(root, alternative)].every(([key, value]) => !fixed.has(key) || fixed.get(key) === value),
  );
  return [
    schema,
    ...(target ? facets(root, target, fixed) : []),
    ...(schema.allOf ?? []).flatMap((part) => facets(root, part, fixed)),
    ...(fitting.length ? fitting : alternatives).flatMap((alternative) => facets(root, alternative, fixed)),
  ];
}

/** The keys a table of `schema` with the values `fixed` may hold, each with its schema. */
function keys(root: Schema, schema: Schema, fixed: Map<string, string>): Map<string, Schema[]> {
  const found = new Map<string, Schema[]>();
  for (const facet of facets(root, schema, fixed)) {
    for (const [key, value] of Object.entries(facet.properties ?? {})) found.set(key, [...(found.get(key) ?? []), value]);
  }
  return found;
}

/** The schema of the value at `key` in a table of `schema` with the values `fixed`; an array's items when `entry`. */
function child(root: Schema, schema: Schema, key: string, fixed: Map<string, string>, entry: boolean): Schema | undefined {
  const named = keys(root, schema, fixed).get(key);
  const any = facets(root, schema, fixed).flatMap((facet) =>
    typeof facet.additionalProperties === "object" ? [facet.additionalProperties] : [],
  );
  const found = named ?? any;
  if (found.length === 0) return undefined;
  const value: Schema = found.length === 1 ? found[0]! : { anyOf: found };
  if (!entry) return value;
  const items = facets(root, value, new Map()).flatMap((facet) => (facet.items ? [facet.items] : []));
  return items.length ? { anyOf: items } : value;
}

/** The values listed for `schema`: its constants, its enumeration, and `true` and `false` for a flag. */
function values(root: Schema, schema: Schema): string[] {
  const found = facets(root, schema, new Map()).flatMap((facet) => [
    ...("const" in facet ? [facet.const] : []),
    ...(facet.enum ?? []),
    ...([facet.type].flat().includes("boolean") ? [true, false] : []),
  ]);
  return [...new Set(found.map((value) => (typeof value === "string" ? JSON.stringify(value) : String(value))))];
}

/**
 * The start of the value being typed at the end of `before`, the text from the `=` to the cursor, an
 * opening quote included. `null` where no value can start, as after one that is complete.
 */
function typing(before: string): string | null {
  const closed = before.replace(/"[^"]*"/g, (value) => "\0".repeat(value.length));
  return /^(?:|[^#]*[[,])\s*("[^"]*|[\w.-]*)$/.exec(closed)?.[1] ?? null;
}

/**
 * How much of `after`, the rest of the line behind a cursor that stands in a quoted value, belongs to
 * that value: up to its closing quote, or to the end of the word when the value has none. The next quote
 * closes it when the line ends there, or goes on as it may behind a value or a key.
 */
export function quotedRest(after: string): number {
  const closed = /^[^"]*"(?=\s*(?:[=,\]}#]|$))/.exec(after);
  return (closed ?? /^[\w.-]*/.exec(after)!)[0].length;
}

/** The nodes a board that wrote `written` defines, each with its simple values. */
function nodes(written: Tables): [string, Map<string, string>][] {
  return [...written].flatMap(([path, node]) => {
    const [table, id, ...inner] = path.split(".");
    return table === "nodes" && id !== undefined && inner.length === 0 ? [[id, node] as [string, Map<string, string>]] : [];
  });
}

/** The ids of the nodes of `written` whose type is among `types`. */
function ids(written: Tables, ...types: string[]): string[] {
  return nodes(written).filter(([, node]) => types.includes(node.get("type") ?? "")).map(([id]) => id);
}

/**
 * The names a board that wrote `written` may give the value of `key` in the table at `path`: for a
 * node's `parent`, the roots, muxes and bridges except the node itself, and `unknown` as well for a
 * USB socket; for the socket a mode of a mux tests or disables, the sockets. `null` for a value that
 * names no node.
 */
function named(written: Tables, path: string[], key: string): string[] | null {
  const [table, id, ...inner] = path;
  if (table !== "nodes" || id === undefined) return null;
  const place = [...inner, key].join(".");
  if (place === "modes.when.socket" || place === "modes.disables") return ids(written, "socket");
  if (place !== "parent") return null;
  const usb = ["usb_c", "usb_a"].includes(written.get(`nodes.${id}`)?.get("category") ?? "");
  return [...ids(written, "root", "mux", "bridge").filter((node) => node !== id), ...(usb ? ["unknown"] : [])];
}

/** The nodes that `allocate` in a mode of a mux may give lanes, when it is the table at `path`: the sockets and bridges under the mux. */
function allocated(written: Tables, path: string[]): string[] {
  const [table, mux, ...inner] = path;
  if (table !== "nodes" || inner.join(".") !== "modes.allocate") return [];
  return ids(written, "socket", "bridge").filter((id) => written.get(`nodes.${id}`)!.get("parent") === mux);
}

/** `id` as a key of a table: bare where TOML allows it, unless `quoted`. */
function asKey(id: string, quoted: boolean): string {
  return !quoted && /^[\w-]+$/.test(id) ? id : JSON.stringify(id);
}

/** The paths of `rig` that the value of `key` in the table at `path` may name: a board, or a device for a socket. `null` elsewhere. */
function files(rig: RigNames | undefined, path: string[], key: string): string[] | null {
  if (rig === undefined) return null;
  if (path.length === 0 && key === "board") return rig.boards;
  if (path.join(".") !== "bindings") return null;
  return Object.hasOwn(rig.sockets, key) ? rig.sockets[key]! : [];
}

/** An inline table left open at the cursor: its key, the text of the entry being typed, and the simple values of its entries. */
type Braces = { key: string; line: string; written: Map<string, string> };

/** The inline table that `before`, a line's text up to the cursor, leaves open and `after` goes on with; `null` if there is none. */
function braces(before: string, after: string): Braces | null {
  const opened = /^([^={]*)=\s*\{([^{}]*)$/.exec(before);
  if (!opened) return null;
  const entries = (opened[2]! + after.split("}", 1)[0]!).split(",").map(assignment);
  const written = entries.flatMap((entry) => (entry ? [[entry.path.join("."), entry.value] as [string, string]] : []));
  return { key: opened[1]!, line: opened[2]!.replace(/^.*,/, ""), written: new Map(written) };
}

/**
 * What to offer at `pos` in the TOML text `doc` of a file that `schema` describes: the keys its
 * table may hold that are not yet written, the listed values of the key being assigned, or the nodes
 * the file defines where one of them is named, in place of the word being typed. An inline table is
 * read as a table when it is written on one line. In a rig, `names` gives what the rig may name when
 * its text names the board given, and the boards, that board's sockets not yet bound and the devices
 * each takes are offered. `null` inside a table header, after a value or an
 * inline table that is complete, or under a key the schema does not know.
 */
export function complete(
  schema: object,
  doc: string,
  pos: number,
  names?: (board: string) => RigNames,
): { from: number; options: Option[] } | null {
  const root = schema as Schema;
  const lines = doc.slice(0, pos).split("\n");
  const before = lines.pop()!;
  const inline = braces(before, doc.slice(pos).split("\n", 1)[0]!);
  if (/^\s*\[/.test(before) || (inline === null && before.includes("{"))) return null;
  const line = inline?.line ?? before;
  const header = [...lines].reverse().map((l) => HEADER.exec(l)).find(Boolean);
  const table = header ? segments(header[1]!) : [];
  const entry = header ? /^\s*\[\[/.test(header[0]) : false;
  const written = tables(doc.split("\n"));
  const scope = [...table, ...segments(inline?.key ?? "")];
  if (inline) written.set(scope.join("."), inline.written);
  const fixedAt = (path: string[]) => written.get(path.join(".")) ?? new Map<string, string>();

  const rig = names?.(written.get("")!.get("board") ?? "");

  const equals = line.indexOf("=");
  const typed = equals < 0 ? /^\s*("[^"]*|[\w.-]*)$/.exec(line)?.[1] : "";
  if (typed === undefined) return null;
  const quoted = typed.startsWith('"');
  const dotted = quoted ? [] : segments(equals < 0 ? typed : line.slice(0, equals));
  const prefix = quoted ? typed : equals < 0 && !typed.endsWith(".") ? (dotted.pop() ?? "") : "";
  const key = equals < 0 ? null : (dotted.pop() ?? "");
  const path = [...scope, ...dotted];

  let at: Schema | undefined = root;
  for (const [i, segment] of path.entries()) {
    at = child(root, at, segment, fixedAt(path.slice(0, i)), entry && i === table.length - 1);
    if (at === undefined) return null;
  }
  const fixed = fixedAt(path);

  if (key === null) {
    const present = new Set(fixed.keys());
    const options = [...keys(root, at, fixed)]
      .filter(([name]) => !present.has(name))
      .map(([name, schemas]) => ({ label: quoted ? JSON.stringify(name) : name, info: schemas.map((s) => s.description).find(Boolean) }));
    const sockets = rig !== undefined && path.join(".") === "bindings" ? Object.keys(rig.sockets) : allocated(written, path);
    const ids = sockets.filter((id) => !present.has(id)).map((id) => ({ label: asKey(id, quoted) }));
    return { from: pos - prefix.length, options: [...options, ...ids] };
  }
  const value = line.slice(equals + 1);
  const inArray = value.trimStart().startsWith("[");
  const field = child(root, at, key, fixed, inArray);
  if (field === undefined) return null;
  const word = typing(value);
  const labels = (files(rig, path, key) ?? named(written, path, key))?.map((id) => JSON.stringify(id)) ?? values(root, field);
  if (word === null || (!word.startsWith('"') && labels.includes(word))) return null;
  return { from: pos - word.length, options: labels.map((label) => ({ label })) };
}

/**
 * The line and column, counted from 1, at which a catalog message says reading the file as a board
 * stopped, which is the first position it names; `null` if the message does not begin with one, as
 * when it only quotes text of the file.
 */
export function faultPosition(message: string): { line: number; column: number } | null {
  const found = /^not a board: TOML parse error at line (\d+), column (\d+)/.exec(message);
  return found ? { line: Number(found[1]), column: Number(found[2]) } : null;
}
