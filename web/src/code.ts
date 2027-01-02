import { autocompletion, type Completion, type CompletionContext, type CompletionResult, completionKeymap, insertCompletionText, pickedCompletion } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { Annotation, Compartment } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { complete, faultPosition, quotedRest } from "./complete";
import type { RigNames } from "./rig-names";
import board from "./report/board.schema.json";
import device from "./report/device.schema.json";
import rig from "./report/rig.schema.json";

const SCHEMAS: Record<string, object> = { board, device, rig };

/** The editor of one file's text, as the page drives it. */
export type CodeEditor = {
  /** Shows `text`, without reporting it as an edit. */
  show(text: string): void;
  /** Shows `text` as the text of another file, without reporting it as an edit: undo does not reach back past it. */
  open(text: string): void;
  /** The text being edited. */
  text(): string;
  /** Marks the line `message` names, or clears the mark when `message` is null. */
  mark(message: string | null): void;
};

const shown = Annotation.define<boolean>();

const theme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "12px",
    color: "var(--ink)",
    background: "var(--panel-2)",
    border: "1px solid var(--line)",
    borderRadius: "6px",
  },
  "&.cm-focused": { outline: "2px solid var(--accent)", outlineOffset: "-1px" },
  ".cm-scroller": { fontFamily: '"JetBrains Mono", ui-monospace, monospace', lineHeight: "18px" },
  ".cm-gutters": { background: "var(--panel-2)", color: "var(--muted)", borderRight: "1px solid var(--line)" },
  ".cm-cursor": { borderLeftColor: "var(--ink)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": {
    background: "color-mix(in srgb, var(--accent) 30%, transparent) !important",
  },
  ".cm-activeLine": { background: "transparent" },
  ".cm-tooltip": { background: "var(--panel)", color: "var(--ink)", border: "1px solid var(--line)" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { background: "var(--accent)", color: "#fff" },
  ".cm-completionInfo": { maxWidth: "320px", whiteSpace: "pre-wrap" },
});

/** Writes `chosen` as it is shown over the text from `from` to `to`, and over the rest of the quoted value the cursor stands in. */
function choose(view: EditorView, chosen: Completion, from: number, to: number): void {
  const quoted = view.state.sliceDoc(from, from + 1) === '"';
  const end = quoted ? to + quotedRest(view.state.sliceDoc(to, view.state.doc.lineAt(to).to)) : to;
  view.dispatch({ ...insertCompletionText(view.state, chosen.displayLabel ?? chosen.label, from, end), annotations: pickedCompletion.of(chosen) });
}

/** Writes `chosen` from the quote before `from`, where the matched text starts. */
function chooseQuoted(view: EditorView, chosen: Completion, from: number, to: number): void {
  choose(view, chosen, from - 1, to);
}

/**
 * The list of `offers` for the text typed from `from`.
 *
 * From the second character after an opening quote on, the offers are matched without that quote, so that a word typed
 * from the middle of an offer is found in it. An offer without a quote is then left out, as it cannot match.
 * While the user types or deletes characters of a word the open list is matched again. Any other text, and an offer
 * typed to its end, asks the schema anew.
 */
function offered(from: number, offers: Completion[]): (typed: string) => CompletionResult {
  const unquoted = offers
    .filter(({ label }) => label.startsWith('"'))
    .map((offer) => ({ ...offer, label: offer.label.slice(1), displayLabel: offer.label, apply: chooseQuoted }));
  const list = (typed: string): CompletionResult => ({
    ...(/^"[^"]{2}/.test(typed)
      ? { from: from + 1, options: unquoted, getMatch: (_: Completion, matched: readonly number[] = []) => matched.map((at) => at + 1) }
      : { from, options: offers }),
    update: (_, __, to, context) => {
      const now = context.state.sliceDoc(from, to);
      return /^"?[\w-]*$/.test(now) && !offers.some(({ label }) => label === now) ? list(now) : null;
    },
  });
  return list;
}

/**
 * An editor of TOML text in `parent`, coloured as TOML, completing keys and values as `complete`
 * offers them for the kind of file `kind()` names (`board`, `device` or `rig`), and calling
 * `changed` after each edit the user makes. `names` gives what a rig on the board it names may name.
 */
export function codeEditor(
  parent: HTMLElement,
  kind: () => string | null,
  changed: () => void,
  names: (board: string) => RigNames,
): CodeEditor {
  const source = (context: CompletionContext) => {
    const of = SCHEMAS[kind() ?? ""];
    const found = of && complete(of, context.state.doc.toString(), context.pos, kind() === "rig" ? names : undefined);
    if (!found) return null;
    const offers = found.options.map(({ label, info }) => ({ label, info, apply: choose, type: label.startsWith('"') ? "enum" : "property" }));
    return offered(found.from, offers)(context.state.sliceDoc(found.from, context.pos));
  };
  const past = new Compartment();
  const view = new EditorView({
    parent,
    extensions: [
      lineNumbers(),
      past.of(history()),
      StreamLanguage.define(toml),
      syntaxHighlighting(classHighlighter),
      autocompletion({ override: [source] }),
      lintGutter(),
      keymap.of([...completionKeymap, ...defaultKeymap, ...historyKeymap]),
      EditorView.contentAttributes.of({ "aria-label": "Text of the file", spellcheck: "false" }),
      theme,
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !update.transactions.some((t) => t.annotation(shown))) changed();
      }),
    ],
  });
  return {
    show(text) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, annotations: shown.of(true) });
    },
    open(text) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
        annotations: shown.of(true),
        effects: past.reconfigure([]),
      });
      view.dispatch({ effects: past.reconfigure(history()) });
    },
    text: () => view.state.doc.toString(),
    mark(message) {
      const at = message === null ? null : faultPosition(message);
      if (at === null || message === null) {
        view.dispatch(setDiagnostics(view.state, []));
        return;
      }
      const line = view.state.doc.line(Math.min(at.line, view.state.doc.lines));
      view.dispatch(setDiagnostics(view.state, [{ from: line.from, to: line.to, severity: "error", message }]));
    },
  };
}
