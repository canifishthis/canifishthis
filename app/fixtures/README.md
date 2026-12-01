# app/fixtures: frozen and release-backed test inputs

Inputs the conformance and tool tests read. Nothing here ships in the app.

| where | what | made by |
|---|---|---|
| `golden/` | release-backed oracles: `taps.json` (the Python decoder's answers), `page-oracle.json` (page v36's own code over the same release), `states.json`, `trout-a11y.json` | `node app/tools/regs-recut/sync.mjs`; the release re-cuts them on its candidate (AGENTS W46) |
| `reference/` | page v36 (html, js) and the calendar copy, frozen; the parity oracle (own README) | `python -m pipeline.tools.emit.calendar` (calendar only) |
| `trout/` | the trout and char table fixtures (`regs-release/`, `section-lines.json`, `trout-hand.json`) | `scripts/trout-refresh.sh` (through `pipeline.deliver.release.regs_fixture`); never by hand, except `trout-hand.json` |
| `access/` | (T1357) the access tags vectors: `input.json` (five real waters + a joined span, refreshed from a bundle; hand cases), `expected.json` (each page's tags and tap sentence as Python writes them) and `access-tags.bin` (the same as an `access-tags/1` file) | `python -m pipeline.tools.emit.access_vectors` (`--refresh` re-reads the real cases); never by hand, except the hand cases in `input.json` |
| `map-style/composed.json` | the phone's and the web's composed map styles, byte for byte (T1154; `tools/style-golden.test.ts` says how it is read) | `STYLE_GOLDEN=write pnpm exec vitest run tools/style-golden.test.ts` (from `app/`), only for a change that means to move the look |
| `reader-states.json` | states for the reader tool | by hand |
| `dfo-feed-2026-11-13.json` | a captured DFO feed for tests | captured once |

Read through the helpers in `app/conformance/src/regs/` and `app/tools/regs-recut/`, never by a literal path in a new test
(`pnpm anchors`). Other fixtures live beside what they test: `app/packages/data/dev/` (releases, feeds).
