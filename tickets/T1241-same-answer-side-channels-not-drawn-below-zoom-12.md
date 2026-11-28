# T1241 — A side channel that answers like its river is not drawn below zoom 12

Status: IN PROGRESS — built on branch `feat/T1241-same-answer-channels-hidden-below-z12` (0.10.0 finish-up chat, lane
T1241); the owner's magnitude rule (2026-11-28) built on top; its side build and the second review to come.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1241 | A side channel that answers like its river is not drawn below zoom 12 | IN PROGRESS — magnitude rule built; side build, second review | a355eb5dd, 2e0409c80, e4620d6c2, b6b004924, 68819b3ec, b3a6e2981 | the magnitude rule's side build and review, the PR, the re-cut's tiles after T1240; T1276 before the first data-only release |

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

## Built (2026-11-28, lane T1241; B' as the main chat set it)
- **Tiles step, from the reach run** (`pipeline/deliver/tiles/calm.py`). A side-channel run is CALM and first drawn at
  z12 (`CALM_FROM_ZOOM`) when all of these hold:
  - it touches its river (main flow of its own FWA code, or the river's own polygon route);
  - it is one water with it;
  - every piece is bound alike: rules, licensing, steelhead, DFO places, tidal, outside B.C., home region, and
    national-park / no-access / permit areas.

  The pieces are listed in `layers/calm.json`, with a count in `atlas.meta.json`.
- **A channel carrying its own closure is kept at every zoom** (`KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE`, the Work line).
  "Its own closure" means one of:
  - a full closure (`bundle.rules.closure_grade`, the one closure predicate: take 0, may not fish for it, no
    condition; any fish, any dates) narrower than a region-wide rule. Region-wide means every extent is `within` a
    region, MU group or basin (`REGION_WIDE_AREA_KINDS`) or within the province, with no water named. The spring
    stream closures and the Region 6 steelhead closure are region-wide; a water row's, a park's, a reserve's or a
    stretch's closure is not;
  - a closed DFO place (a reach row with a `closure`, AGENTS 68).

  No single function said "narrower than region-wide" before: `region_wide` is new in `calm.py`. Its proper home is
  beside `closure_grade`, as a typing the reach run writes once per rule (proposed, not built). The corpus rules are
  held to the reach run's `entry_digests`; the tiles refuse any other corpus.
- **Proofs, in the bundle build** (`bundle/calm.py`):
  - every listed piece is in its river's part with the same reader key, rule set, DFO chain, no-access, outside and
    note;
  - no listed piece carries its own closure in the reach run this bundle is built from.

  Either failure refuses the build with "rebuild the tiles on this reach run: python -m pipeline build --force tiles".
- **Tiles stage key: the atlas alone (P18).** Tiles run after reach, not keyed on it, so a data-only build never
  re-ships them. Suppose a data release gives a hidden channel its own closure or a different answer: the tiles keep
  their old list, and the bundle build on the new reach run refuses it, naming the piece and the command. A channel
  that becomes calm stays drawn until the next tile cut, which is harmless.
- **T1240 composes:** the flag reads whatever the reach run binds.
- **Tiles, not style:** a feature absent below z12 cannot be tapped, outlined or labelled; no app change.

## By magnitude (owner 2026-11-28, built on top)
The owner, on the creeks left short: "This should be handled auto matically if you use magnitude to drop pieces since
the braid will have the magnitude of the feeder stream too". The planning chat confirmed the build at 08:30.

- **The rule** (`calm.calm_zoom`, `HIDE_BY_OWN_MAGNITUDE`). A calm piece is first drawn at
  min(12, max(its zoom, the rung of its OWN magnitude)). The rung comes from the one ladder
  (`ladder.zoom_for_magnitude`), the rule that draws any creek. Before this, a side channel was drawn with its whole
  run, from the run's biggest piece's rung. The hole filling (`fill_zooms`) runs after, as before. The own-closure keep
  and the bundle's proofs are unchanged.
- **On top of the same-answer test, not instead of it.** Measured on the 11-28 baseline at z11, hiding every side line
  under its rung would hide:
  - 999 lines the bundle has not proven to answer like their river, 189 of them with their own closure;
  - 22 creeks left short.

  On top, only proven pieces hide, as before.
- **His premise holds at 25,651 of 25,909 creek mouths on side channels** (FWA: a channel's magnitude counts the
  headwaters flowing into it).
  - **The exceptions:** 258 mouths, 28 of them on lines drawn below z12. These are big tributaries that also touch a
    magnitude-1 connector of the braid while their own line joins the main stem (the Fort Nelson River on a Liard
    side piece: 76,575 against 1).
  - **Why no creek is left short anyway:** such a tributary meets the main stem (observed in the simulation, not
    assumed). Where a river's only way on is a magnitude-1 braid piece (the Taleomey River), the hole filling draws it
    back. **Now enforced:** the tile build refuses any line left ending short by a hidden piece (`calm.short_ends`,
    `export._calm_short_ends`; `calm_creeks_short: 0` in `atlas.meta.json`, a data test). A drawn lake whose outlet
    is hidden is reported (`lakes_without_a_drawn_outlet` in `calm.json`), not refused.
  - **Pinned by tests** (`test_tiles_calm.py`): a creek-fed channel, the Liard pattern, the Taleomey pattern.
- **Built** (side5, 11-28 baseline atlas + reach run, release r-a9b38fd42fde; simulated row for comparison). No answer
  changed (1,952,275 sections); 87 bundle tables, verdicts, status index identical; only the 730 listed lines moved:

  | zoom | z6 | z7 | z8 | z9 | z10 | z11 |
  |---|---|---|---|---|---|---|
  | side lines drawn today | 109 | 434 | 1,027 | 1,794 | 3,518 | 5,643 |
  | hidden, whole runs (first build) | 37 | 158 | 403 | 798 | 1,731 | 2,881 |
  | hidden by magnitude, simulated | 19 | 66 | 164 | 277 | 493 | 632 |
  | hidden by magnitude, built | 19 | 66 | 164 | 276 | 492 | 635 |
  | creeks left short, first build | 16 | 85 | 201 | 419 | 1,001 | 1,809 |
  | creeks left short, built | 0 | 0 | 0 | 0 | 0 | 0 |

- **A new look the owner sees on staging:** the calm gain is smaller. 635 lines hide at z11 instead of 2,881; at the
  Skeena's z10 frame, 18 of 73 instead of 30.
- **Known look: a braid piece can end or start on a hidden piece**, six in the build (`calm.json`, not refused):
  - z8-z11: Kshwan River 763501 (magnitude 137) ends on a 396 m magnitude-1 piece;
  - z10: a nameless channel 763685 (magnitude 25) and Tuchodi River 450442 (21) start off the river;
  - z11: Stikine River 764472 (magnitude 13) ends on a 750 m magnitude-1 piece; a nameless channel 759986 (12) and
    Tucha Creek 450073 (11) start off the river. Tuchodi and Tucha each start from an undrawn lake and a hidden piece.
  - Lakes with no drawn outlet (reported): 1311741 via Liard 451016 (z10); 1635157 via Dease 448588 and 1902656 via
    Kechika 448307 (z11).
- **The 450 lines closed with their river:** 396 drawn at z11 anyway; the question is dropped, 54 remain.
- **Open for later (not asked now):** hide named braids holding a nameless connector piece. 499 lines; 165 are drawn
  anyway by magnitude, so 334 would still hide.

## Measured, first build, whole runs (final side build, 11-28 baseline; notes `night-notes-2026-11-28-finish-up/T1241`)
- **Built (e4620d6c2):** 2,881 of 5,643 lines drawn below z12 now draw from z12 (2,635 of 4,181 named). At z10: 1,731
  of 3,518.
- **Kept:** 756 calm lines carry their own closure; 58 calm lines' river is drawn only later (second review).
- **By river** (hidden at z10 / z11): Skeena at the Exchamsiks 30 of 73 / 14 of 51; Squamish 0 of 12 / 6 of 6;
  Klinaklini 0 of 10 / none, 4 kept for their own closure.
- **No answer changed** (r-5e5e0369ce6d → r-2105de2dea7b, 1,952,275 sections); 87 bundle tables, verdicts, status
  index identical; binding diff empty (same reach run, same handles).
- **Tiles:** 197,633,184 → 197,354,009 bytes.
- **Reported, not refused:** 450 hidden lines have a `closed` day in the status index, each closing together with its
  river under a region-wide closure (the owner's question).
- **Measured alternatives:** A (closed channels hidden too): 3,693 lines; status-index B: withdrawn (a rebuild cycle).

## Second review (main chat, 2026-11-28): merge, with these on the branch
- Fixed (e4620d6c2):
  - a run hides only where its river is drawn from the run's own first zoom or earlier;
  - the refusal names the release path (`--force tiles --hold-latest`, then rerun the release) and the plain build's,
    and the release's Stop quotes the failed stage's last lines;
  - access beyond the map's colour is page-only (stated in `bundle/calm.py`); the area kinds and the proof's place in
    the bundle build are pinned by tests.
- **Medium finding, follow-up T1276:** the manifest's `tiles.compatible` (`deliver/release/manifest.py:27,52`) still
  pairs any tile build of the atlas with any data release. After a data-only release, a device holding older tiles (an
  offline pack) would draw new answers with old hide flags. This must be fixed before the first data-only release
  after 0.10.0.
- **The re-cut builds the tiles after T1240 is in.** They rebuild anyway: `regions.py` is in the tiles key.
- **T1240 and this branch both touch `test_t117_walks.py` and `test_tiles.py`:** expect text conflicts at merge.

## Owner
- [x] 2026-11-28 — Also keep every channel closed on any day, region-wide closures included (+450 lines kept on the
  11-28 baseline; needs a second tiles pass in every build)? Default: no, as built. → dropped by the magnitude rule
  (planning chat, 08:30): 396 of the 450 are drawn at z11 anyway; 54 remain, hidden with their river.
- [x] 2026-11-28 — Creeks left short of the river below z12 (1,809 lines at z11 end on a hidden braid, median gap 295 m /
  6.8 px): (A) accept, as built; (B) a hidden run carrying a creek mouth stays whole (+2,388 lines back of 2,881);
  (C) only the pieces from the mouth to the river stay (+1,571 back); (E) C only where the gap is at least 6 px
  (+931 back). Numbers and picture: lane notes `T1241/REPORT.md`, `T1241-connectors.png`. → "This should be handled
  auto matically if you use magnitude to drop pieces since the braid will have the magnitude of the feeder stream too"
  (2026-11-28 morning; built: `## By magnitude`; lane notes `T1241/MAGNITUDE-REPORT.md`, `T1241-magnitude.png`).
