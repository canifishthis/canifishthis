# T1241 — A side channel that answers like its river is not drawn below zoom 12

Status: IN PROGRESS — built on branch `feat/T1241-same-answer-channels-hidden-below-z12` (0.10.0 finish-up chat, lane
T1241); the main chat's second review and PR next.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1241 | A side channel that answers like its river is not drawn below zoom 12 | IN PROGRESS — built, side build measured | — | second review, PR, then the re-cut's tile rebuild |

Source: the owner's pick of 2026-11-26 (planning chat): "D: simplify the water itself" (which includes C's map
calming), and "Hold the re-cut for all of them". The notes: `braids-design` (option A "map-only hide below z12"),
`water-options` (C: "same-answer side channels not drawn until z12 = 4,005 lines"). Related: T1176, T1240, T1242.

## Work
1. The tiles step marks each side-channel line "same answer as its river" (the keep flag): a channel that carries its
   own name, its own rule, a closure, or a different answer than its river is kept at every zoom.
2. Below zoom 12 only the keep-flagged lines draw. The first estimate is 4,005 named-water lines hidden (60 of 77 lines
   at zoom 10 on the Skeena); unnamed lines are known only once the flag exists. Tiles and deliver rebuild, about 45
   minutes; no binding and no section id changes.
3. Pictures at z10-z13 on the Skeena, the Squamish and the Klinaklini before and after, with the count hidden per zoom.

## Acceptance
No closed or differently answering channel is ever hidden (a test over the bundle); counts per zoom match the
estimate; pictures sent to the owner.

Severity: low (a look). Model: Opus. Size: M. Built by the data and release chat.

## Built (2026-11-28, lane T1241)
- **Where the flag is cut: the tiles step, from the reach run** (`pipeline/deliver/tiles/calm.py`). A run of side-channel
  pieces is CALM when it touches its river (drawn main flow of its own FWA watershed code, or that river's own polygon
  route), is one water with it (same registry items and name: a channel with its own name is kept), and every piece of
  the run and of that river is bound alike: the same rules (entry, rule, reach or tributary), licensing placements and
  carried units, steelhead presence rows, DFO salmon places, tidal owner, outside B.C., region home, and the same areas
  of the three kinds that reach an answer or the map's colour without a rule (national parks, no-access and permit land,
  `ANSWER_AREA_KINDS`). Calm pieces drawn before z12 are first drawn at z12 (`CALM_FROM_ZOOM`), before `fill_zooms`, so
  a calm piece that is the only link in its water still draws. Listed in `layers/calm.json`; `atlas.meta.json` `calm`.
- **Why not the verdicts directly:** the tiles are built before the bundle (the bundle reads their polygons). The flag
  is the identity of the INPUTS the bundle answers from, and **the bundle proves it** (`pipeline/deliver/bundle/calm.py`,
  in the build): every listed piece must carry its river piece's whole answer key, read from the groupings the bundle
  already made (the same part of the water, or the same unnamed part; the same reader key and rule set, DFO chain,
  mostly-no-access, outside B.C. and note), else the build is refused naming the piece and the fix
  (`pipeline build --force tiles`). Tiles stay keyed on the atlas
  (P18: a data-only build never re-ships them); they run after reach (`after`), not keyed on it.
- **Why the tiles and not the style:** a feature absent below z12 cannot be drawn, tapped, highlighted, outlined, striped
  closed or labelled (`stream_name` is merged from the written first zooms) on the web, the phone or an offline map; no
  app change. A style hide needs a per-section release fact in ~25 paint expressions, a tap filter (a transparent
  feature is still under a finger) and the water copies.
- **T1240 composes:** the flag reads whatever bindings the reach run has; it does not depend on which parts exist. A fold
  that makes a channel bound like its river makes it calm at the next tile build; one that makes it differ is caught by
  the bundle's proof until the tiles are rebuilt.
- Tests: `pipeline/tests/test_tiles_calm.py` (a tiny atlas + reach run through the real writer; the bundle proof on the
  real schema; three `needs_tiles`/`needs_bundle` tests over the data under test, the acceptance).

## Measured (side build on the 11-28 baseline atlas + reach run; lane notes `night-notes-2026-11-28-finish-up/T1241`)
- Lines drawn below z12 that now draw from z12: 3,693 of 5,643 (3,324 of 4,181 on named waters); z10: 2,214 of 3,518.
  Skeena at the Exchamsiks, z10: 30 of 73. The estimate (4,005 named) matched by name only. The rule also keeps a run
  with no drawn river of its own code beside it (1,066 lines), a run mixing a nameless connector into a named braid
  (499), and a run bound otherwise (53).
- No answer changed: the answers diff found none in 1,952,275 sections; all 87 bundle tables, the verdicts and the
  status index are identical; the bundle's proof passed all 3,693; tiles 197.6 MB -> 197.3 MB.

