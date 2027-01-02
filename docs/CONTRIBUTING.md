# Contributing to mblint

[日本語](CONTRIBUTING.jp.md)

## Language

mblint is an open-source project. Write code comments, docstrings, commit messages and pull requests in English.

Documentation is written in English and kept with a Japanese counterpart:

| English | Japanese |
| --- | --- |
| `README.md` | `docs/README.jp.md` |
| `docs/**/<name>.md` | `docs/**/<name>.jp.md`, in the same directory |

The English file is the source. Change both files of a pair in the same commit, so that neither side describes a state the other has left.

## License

mblint is licensed under either of [MIT](../LICENSE-MIT) or [Apache-2.0](../LICENSE-APACHE), at your option.

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in mblint by you, as defined in the Apache-2.0 license, shall be dual licensed as above, without any additional terms or conditions.

## Where things are written

| Question | Place |
| --- | --- |
| What the product must do | [`docs/prd.md`](prd.md) |
| What the product must do about data it cannot fully verify, and about observing real hardware | [`docs/prd-probing-confidence.md`](prd-probing-confidence.md) |
| What the data files contain and how the passes evaluate them | [`docs/spec/schema.md`](spec/schema.md), [`docs/spec/passes.md`](spec/passes.md) |
| Why a design decision was made | `docs/adr/NNNN-<title>.md`, written as in [Architecture decision records](#architecture-decision-records) |
| Which real boards are described, and where their values come from | [`docs/reference-boards.md`](reference-boards.md) |
| Which real devices are described, and where their values come from | [`docs/reference-devices.md`](reference-devices.md) |
| What is still undecided | [`docs/spec/open-issues.md`](spec/open-issues.md) |
| User actions entered so far and their results | [`docs/user-actions.md`](user-actions.md) |
| What an interface guarantees | The docstring of the type or function |
| Why a single change was made | The commit message, in one or two sentences |

A decision that settles an open issue is written into the specification and recorded as an ADR, and the issue is removed from `open-issues.md`.

## Architecture decision records

Each decision is a file `docs/adr/NNNN-<title>.md` with a Japanese counterpart `NNNN-<title>.jp.md`, numbered in order of acceptance. A file has these parts:

| Part | Contents |
| --- | --- |
| Title | `ADR-NNNN: <the decision, stated as a sentence>` |
| Status | `Accepted`, or `Superseded by ADR-NNNN` |
| Context | The forces that made a decision necessary |
| Decision | What was decided |
| Rationale | Why this option |
| Alternatives not taken | The options rejected, and why |
| Consequences | What follows from the decision; omitted if nothing does |

An ADR carries no date. The commits that touch the file record when it was accepted and every later change, and a date written in the file could disagree with them.

An accepted ADR is not rewritten, so that what was decided at the time stays readable after the decision is replaced. A decision that replaces it is a new ADR, and the old one only has its status changed to `Superseded by ADR-NNNN`.

## Development workflow

Changes follow the Red-Green-Refactor cycle:

1. Write a test that states the expected behaviour and watch it fail.
2. Write the smallest change that makes it pass.
3. Refactor with all tests green.

Keep structural changes (renames, moves, extractions) and behavioural changes in separate commits.

`main` changes only through pull requests whose CI passes, because each commit on `main` is published at mblint.shortarrow.jp.

Before opening a pull request, run the checks that CI runs on every pull request:

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
cargo test -p mblint-core --features ts export_bindings && test -z "$(git status --porcelain web/src/report)"
for board in data/boards/*/*.toml; do cargo run -q -p mblint -- lint --data-root data "${board#data/}"; done
(cd web && npm ci && npm run build:wasm && npm test && npm run test:e2e && npm run build-storybook && npm run test:stories && npm run build)
```

The last line needs the `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`), the `wasm-bindgen` command line of the version in `Cargo.lock` (`cargo install wasm-bindgen-cli --version <version>`), and Node.js 26. `npm run test:e2e` runs the tests that need a browser's layout in Chromium, those of the sidebars' widths, the dialogs, the theme and the rig's editor in Firefox and WebKit as well, and those of `touch.e2e.ts` in Chromium with a touch screen; `npx playwright install chromium firefox webkit` downloads the browsers once. The run leaves pictures of the page under `web/screenshots/`, which CI keeps as the artefact `screenshots`. `npm run test:stories` opens every story of the Storybook that `npm run build-storybook` builds and fails on one that draws nothing or throws.

`npm run storybook` serves the Storybook at <http://localhost:6006>: the cards and branches of the bracket with their bars, the report, the indicators and toasts, the editor's colours, completion and marks, and the header and the sidebars, each drawn by the code the page draws them with. A story of the bracket or the report draws from data through `web/src/view.ts`; one of the header or a sidebar takes its markup from `web/index.html`. Each story is drawn in the system's light or dark theme until the theme is picked in the toolbar.

## Repository layout

| Path | Contents |
| --- | --- |
| `.cargo` | Cargo settings, including where ts-rs writes the report types |
| `.github/workflows` | CI, which runs the checks above and a scan for leaked secrets, and a weekly check that Cloudflare's FAQ on Web Analytics, which the privacy pages cite, still says it does not log query strings, and a weekly read of the advisories against the Rust and npm lockfiles, which is no check of a pull request |
| `crates/mblint` | The `mblint` command line, which prints the core's report |
| `crates/mblint-core` | Topology model and resolution passes, shared by the CLI and the Wasm build |
| `crates/mblint-wasm` | The core as Wasm for the web simulator, which returns the core's report |
| `data/` | Data root holding the reference boards |
| `docs/` | Requirements, specifications, ADRs and open issues |
| `docs/examples` | Example files that are not products, for trying mblint |
| `scripts/` | A script that prints, read-only, the Cloudflare settings the marketplace's privacy page depends on, for someone holding an API token to run |
| `web/` | The web simulator page, in TypeScript, and its Cloudflare Workers configuration |
| `web/src/report` | The report types for TypeScript, generated from the core |
