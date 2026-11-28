# T1241 — A side channel that answers like its river is not drawn below zoom 12

Status: IN PROGRESS — built on branch `feat/T1241-same-answer-channels-hidden-below-z12` (0.10.0 finish-up chat, lane
T1241); second review: merge, after the owner's answer on the 457 lines closed with their river (Owner).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1241 | A side channel that answers like its river is not drawn below zoom 12 | IN PROGRESS — reviewed (merge), waits on the owner's answer | a355eb5dd, 2e0409c80, e4620d6c2 | the owner's answer, the PR, the re-cut's tiles after T1240; T1276 before the first data-only release |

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

## Measured (final side build, 11-28 baseline atlas + reach run; notes `night-notes-2026-11-28-finish-up/T1241`)
- **Built (e4620d6c2):** 2,881 of 5,643 lines drawn below z12 now draw from z12 (2,635 of 4,181 named). At z10: 1,731
  of 3,518.
- **Kept:**
  - 756 calm lines carry their own closure;
  - 58 calm lines' river is drawn only later (second review).
- **By river:**

  | place | z10 hidden | z11 hidden | kept, own closure |
  |---|---|---|---|
  | Skeena at the Exchamsiks | 30 of 73 | 14 of 51 | — |
  | Squamish | 0 of 12 | 6 of 6 | — |
  | Klinaklini | 0 of 10 | — | 4 |

- **No answer changed** (`answers_diff`, release r-5e5e0369ce6d → r-2105de2dea7b, 1,952,275 sections).
- **Identical to the baseline:** all 87 bundle tables, the verdicts and the status index. The binding diff is empty
  (same reach run, same handles).
- **Tiles:** 197,633,184 → 197,354,009 bytes.
- **Reported, not refused:** 450 hidden lines have a `closed` day in the status index, each closing together with its
  river under a region-wide closure (the owner's question).
- **Measured alternatives:**
  - A (closed channels hidden too): 3,693 lines.
  - Status-index B: withdrawn, a cycle in the rebuild.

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
- [ ] 2026-11-28 — Also keep every channel closed on any day, region-wide closures included (+450 lines kept on the
  11-28 baseline; needs a second tiles pass in every build)? Default: no, as built.
- [ ] 2026-11-28 — Creeks left short of the river below z12 (1,809 lines at z11 end on a hidden braid, median gap 295 m /
  6.8 px): (A) accept, as built; (B) a hidden run carrying a creek mouth stays whole (+2,388 lines back of 2,881);
  (C) only the pieces from the mouth to the river stay (+1,571 back); (E) C only where the gap is at least 6 px
  (+931 back). Numbers and picture: lane notes `T1241/REPORT.md`, `T1241-connectors.png`.
