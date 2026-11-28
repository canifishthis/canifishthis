# T1241 — A side channel that answers like its river is not drawn below zoom 12

Status: IN PROGRESS — built on `feat/T1241-same-answer-channels-hidden-below-z12` with the owner's magnitude rule; side
build side5 accepted, reviewed MERGE; the PR.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1241 | A side channel that answers like its river is not drawn below zoom 12 | IN PROGRESS — reviewed MERGE, the PR | a355eb5dd, 2e0409c80, e4620d6c2, b6b004924, 68819b3ec, b3a6e2981 | the PR, the re-cut's tiles after T1240; T1276 before the first data-only release |

Source: the owner's pick of 2026-11-26 (planning chat): "D: simplify the water itself" (which includes C's map
calming), and "Hold the re-cut for all of them". The notes: `braids-design` (option A "map-only hide below z12"),
`water-options` (C: "same-answer side channels not drawn until z12 = 4,005 lines"). Related: T1176, T1240, T1242.

## Work
1. The tiles mark each side channel "same answer as its river"; one with its own name, rule, closure or answer is kept.
2. Below z12 only kept lines draw (estimate 4,005 named lines; 60 of 77 at z10 on the Skeena); no binding changes.
3. Pictures z10-z13 on the Skeena, the Squamish and the Klinaklini, before and after, with counts per zoom.

## Acceptance
No closed or differently answering channel is ever hidden (a test over the bundle); counts match; pictures sent.

Severity: low (a look). Model: Opus. Size: M. Built by the data and release chat.

## Built (2026-11-28, lane T1241; B' as the main chat set it)
- **Tiles step, from the reach run** (`tiles/calm.py`): a side-channel run is CALM when it touches its river (main flow
  of its own FWA code, or the river's polygon route), is one water with it, and every piece is bound alike (rules,
  licensing, steelhead, DFO places, tidal, outside B.C., home region, national-park / no-access / permit areas). Listed
  in `layers/calm.json`, counted in `atlas.meta.json`.
- **Kept at every zoom: a channel with its own closure** (`KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE`): a full closure
  (`closure_grade`) narrower than region-wide (`region_wide`: within a region, MU group or basin, or the province, no
  water named), or a closed DFO place. Proper home of `region_wide`: beside `closure_grade` (proposed, not built).
- **Proofs in the bundle build** (`bundle/calm.py`): each listed piece is in its river's part with the same answer key,
  and carries no own closure in this bundle's reach run; else refused, naming `python -m pipeline build --force tiles`.
- **Tiles stage key: the atlas alone (P18)**, run after reach: a data release that changes a hidden channel's answer
  is refused at the bundle. Tiles, not style: a feature absent from a tile cannot be tapped or labelled; no app change.

## By magnitude (owner 2026-11-28, built on top)
The owner, on the creeks left short: "This should be handled auto matically if you use magnitude to drop pieces since
the braid will have the magnitude of the feeder stream too". The planning chat confirmed the build at 08:30.

- **The rule** (`calm.calm_zoom`, `HIDE_BY_OWN_MAGNITUDE`): a calm piece is first drawn at min(12, max(its zoom, the
  rung of its OWN magnitude on the one ladder, `ladder.zoom_for_magnitude`)), not with its whole run; `fill_zooms`
  runs after, as before; the own-closure keep and the bundle's proofs are unchanged.
- **On top of the same-answer test, not instead of it:** replacing it would hide 999 lines at z11 the bundle has not
  proven to answer like their river (189 with their own closure) and leave 22 creeks short.
- **His premise holds at 25,651 of 25,909 creek mouths on side channels** (FWA counts a channel's own headwaters).
  - **The exceptions:** 258 mouths (28 on lines below z12): big tributaries also touching a magnitude-1 connector
    while their own line joins the main stem (the Fort Nelson River on a Liard side piece: 76,575 against 1).
  - **Why no creek is left short anyway:** such a tributary meets the main stem, and the hole filling draws back a
    river's only way on (the Taleomey River). **Enforced:** the tile build refuses any line left short by a hidden
    piece (`calm.short_ends`; `calm_creeks_short: 0` in `atlas.meta.json`, a data test); a drawn lake whose outlet is
    hidden is reported (`lakes_without_a_drawn_outlet`). Tests pin a creek-fed channel, the Liard and Taleomey cases.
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
- **A new look on staging:** a smaller calm gain, 635 hidden at z11 instead of 2,881 (Skeena z10: 18 of 73, not 30).
- **Known look: a braid piece can end or start on a hidden piece**, six in the build (`calm.json`, not refused):
  ends: Kshwan River 763501 (z8-z11, on a 396 m magnitude-1 piece), Stikine 764472 (z11, 750 m); starts: nameless
  763685 and Tuchodi 450442 (z10), nameless 759986 and Tucha Creek 450073 (z11; Tuchodi and Tucha from an undrawn
  lake and a hidden piece). Lakes with no drawn outlet: 1311741 via Liard 451016 (z10); 1635157 via Dease 448588 and
  1902656 via Kechika 448307 (z11).
- **The 450 closed with their river:** 54 still hidden at z11; the question is dropped. **Later, not asked:** hiding the
  499 named braids holding a nameless connector would hide 334 (165 are drawn by magnitude anyway).

## First build and its review (history; numbers in lane notes `T1241/REPORT.md`)
- First build (whole runs, e4620d6c2): 2,881 of 5,643 hidden at z11; no answer changed; tiles 197,354,009 bytes; 756
  kept for their own closure, 58 whose river is drawn only later. Alternative A (closed hidden too): 3,693.
- Second review (main chat, 11-28): merge. Fixed: a run hides only where its river is drawn from its first zoom; the
  refusal names the release path; access beyond the map's colour is page-only. Follow-up T1276 (Medium): the
  release's `tiles.compatible` must name the calm vintage before the first data-only release after 0.10.0.
- The re-cut builds the tiles after T1240; both touch `test_t117_walks.py` and `test_tiles.py`.

## Owner
- [x] 2026-11-28 — Also keep every channel closed on any day, region-wide closures included (+450 lines kept on the
  11-28 baseline; needs a second tiles pass in every build)? Default: no, as built. → dropped by the magnitude rule
  (planning chat, 08:30): 396 of the 450 are drawn at z11 anyway; 54 remain, hidden with their river.
- [x] 2026-11-28 — Creeks left short of the river below z12 (1,809 lines at z11; options A-E, lane notes
  `T1241/REPORT.md`). → "This should be handled auto matically if you use magnitude to drop pieces since the braid
  will have the magnitude of the feeder stream too" (built: `## By magnitude`; `T1241/MAGNITUDE-REPORT.md`).
