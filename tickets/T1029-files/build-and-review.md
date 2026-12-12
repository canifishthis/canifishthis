# T1029 — what was built, the heavy gates and review #112 (moved verbatim from the ticket, T1493 budgets)

## Q5 show-me (`T1029-shots/v3-q5-creeks-show-me.png`, light, Salmon map, Aug 15) — text to paste to the owner
**What is printed.** DFO, Region 6, under the heading "Kitimat River (including tributaries)": "on west bank between
signs at Kitimat hatchery outfall." All, Apr 1 to Mar 31: No fishing for salmon. And "downstream of Highway #37 bridge."
Coho Apr 1 to Oct 31: 4 per day, only 2 over 50 cm; Chum and Pink Apr 1 to Aug 31: 2 per day; Chinook Aug 1 to Dec 31:
No fishing for chinook. The B.C. synopsis (p.51, `kitimat_river.r1`): "No Fishing on the west half of river between
fishing boundary signs near Kitimat Hatchery outfall".

**The 12 creeks.** One creek joins the closed stretch, on the west bank, 214 m above the downstream sign; the other 11
all drain into it (two through the sewage-lagoon ponds). All are unnamed streams.

**Reading 1 (today): the creeks keep today's answer.** On Aug 15 all 12 read SALMON Open: coho 4 a day (only 2 over
50 cm), pink 2 a day, chum 2 a day; chinook and sockeye closed — from DFO's "Kitimat River (including tributaries),
downstream of Highway #37 bridge" row, with the B.C. synopsis. No bank caveat. Nothing changes.

**Reading 2: the creeks closed like the west bank.** All 12 change: an angler on any of them reads SALMON Closed, "No
fishing for salmon", Apr 1 to Mar 31 (all year), from the west-bank row. Still no stripe and no bank caveat on a creek.

**My reading (not fact):** DFO's "(including tributaries)" is the heading over the whole Kitimat table; the west-bank
row is a small closure at the hatchery outfall on the river's own bank. It most plausibly means the river's west bank
there, not every creek draining into that 746 m of bank: Reading 1.

(How "today" was read: the web app over the live 0.9.0 release and atlas, each section tapped on Aug 15 and its card
read; all 12 creeks are one salmon chain, so they answer alike. One tap, creek 975982, landed beside its line; its chain
is the same.)

## Build of look B (lane L18, 0.9.1, after the owner's pick) — what is built, what is left
Built and tested (0cc340500; no data release needed for these):
- The app's four runtime layers (`stream-bank-{r,l}` halves, `stream-bank-cue-{r,l}` closed dashes, one fixed dash per
  layer as MapLibre Native needs) from zoom 13 up (`BANK_MINZOOM`, owner 2026-11-24); `tools/bank-cue.test.ts`
  (evaluates the runtime style; mutation-proved). Nothing sets `bk`/`bks`/`bko` yet, so no frame draws a cue.
- `pipeline/deliver/bank_side.py` production-grade: deterministic (sorted, file bytes only), every section asked for
  ends with a side (+1/-1) or a TYPED reason (`Why`: along_axis, pieces_disagree, no_line, written_twice,
  polygon_reach) — never a guess; `report()` gives what ships and what the build must print. On the live 0.9.0 layers:
  Kitimat 1234098 → -1 (west = left of the drawn line); Kildala 1846283 → `polygon_reach` (the report the brief asked
  for: a one-bank place landing on a polygon reach is seen, not skipped). `test_bank_side.py`, 5 mutations caught.

Left (the plan; needs a scratch bundle build, i.e. heavy.sh, held 2026-11-24 for the 0.9.0 production build):
1. Bundle (`deliver/bundle/build.py`, right after `_salmon.build`; the tiles dir is already read there for access and
   undrawn): for each `p[lid]` with `side`, its sections = those whose chain's `u` holds `lid`; `sides_from_layer(
   <tiles>/layers/stream.geojsonl, {sid: side}, <tiles>/layers/lake.geojsonl)`; ship `p[lid]["bk"] = {sid: ±1}` and
   print `report()`'s reasons (a polygon reach included). Additive: the 0.9.0 app's parser checks only `p[lid].side`
   (`release/0.9.0` `core/src/salmon.ts` L308) and ignores other keys; no `bk` → no cue (new app + old data). Size: the
   salmon head is 101,480 B gz in the 0.9.0 release against the 110,000 B gate; `bk` adds ~21 B per bank place (2 today).
2. Rule book `side` (Q6, "Yes, stripe it too"): the same per-section side for a synopsis rule with `side` (the regs
   bundle's beside rows, `f.side`), so the Standard/Trout colouring sets `bks = status.<the rule's own answer>`.
3. App: `packages/data` decodes `p[lid].bk`; the salmon colouring path (`map/src/colouring.ts`, `web/useChannels`,
   `native/useColouring`) sets per bank section `bk` = the sign, `bks = salmon.<category of the bank place's own chain
   that day>`, `bko = salmon.<the section's own category>`; cleared on day / mode change like `sp`. Creeks: none (a bank
   place's tributaries carry no `bk`; owner: "No stripe on creeks").
4. Style source (rule 28): every stream overlay today (`stream-closed`, the issue stripe, gear marks) is a runtime layer
   in `runtime-style.ts`; `layers.source.json`'s DSL has no construct for an offset half-line by feature-state. Putting
   look B there needs a style-builder extension — a question for the coordinator (keep the runtime-layer form, as
   `stream-closed`, or extend the builder).
5. Proof: scratch bundle (heavy), `app_reads` / `pack --check` / size gates, old app + new data and new app + old data,
   web shots of the REAL wired build `built-b-*` (light + dark, z12/13/14/16).

Q4 (polygon reach, "Along the bank edge"): DESIGNED, NOT BUILT — the edge rule and the Kildala picture above
(`v2-q4-bank-edge-*`); needs its own tile layer (a tile build). Until then `bank_side` reports `polygon_reach`.

Device walk (add to the device list): on the pinned MapLibre Native (pin.env 3a6b955), a one-bank stretch at z12
(nothing), z13, z14, z16 in Salmon and Standard: the two halves offset to their sides (`line-offset` from a zoom curve),
the closed dashes on the bank's half only (one fixed `line-dasharray` per layer), light + dark.

## Owner answer on the 12 creeks (2026-11-24 ~12:15 MST, verbatim)
"i think closed we need a clean way to have this calculated from extents so it fits into structure nicely"
= Reading 2: the creeks draining into the closed bank read salmon Closed from the west-bank row; no stripe, no bank
caveat on a creek ("No stripe on creeks and only tributaries on the one bank side get included" stands). It must be
COMPUTED from the extent in the normal structure, never a hand list and never a Kitimat special case.

### The clean way, measured (lane L18) — and what it costs (NOT built: needs atlas + reach + bundle runs, heavy hold)
What already is: the REACH run binds the 12 creeks to the bank place through the ordinary tributary walk (the place's
heading "(including tributaries)", T807) — `reaches/full/dfo_salmon.jsonl.gz` row
`6:kitimat-river:on-west-bank-between-signs-at-kiti` holds 13 sections. They are DROPPED only at delivery:
`deliver.salmon`'s one-bank branch keeps the river's own sections (beside, `u`) and discards the walk's (review of #61),
so the creeks answer by their other places (Open).

The bank side of a tributary needs NO geometry at reach time: FWA's `LEFT_RIGHT_TRIBUTARY` (the side a stream enters
its parent, looking downstream) is in the source streams layer and not yet carried into the atlas. Measured: 360639090
(the one creek joining the stretch) = RIGHT; the Kitimat flows SW at the signs, so right looking downstream = WEST —
the same answer `bank_side`'s geometry gives. (The others' values are relative to THEIR parents, not the Kitimat: they
take their root's side.)

Plan (each step general for every one-bank extent; a typed reason where it cannot say, never a guess):
1. Atlas: carry `LEFT_RIGHT_TRIBUTARY` per blue line into the graph (a field on the stored graph: an atlas rebuild,
   `build --atlas` beside the live one, then `build_parity`).
2. Reach (`dfo_salmon.resolve_all` → the walk's roots): a place with a bank keeps the tributary systems whose ROOT joins
   its own stem inside the extent on that bank; the bank word → "left/right looking downstream" from the stem stretch's
   flow direction (the atlas knows mouth→source per line, `cutting.line_coords_2d`); roots with `NONE`/unknown side →
   `tributary_side_undetermined`, kept as today and reported; the other bank → `tributary_other_bank`, out of the place.
   A reach rerun; `binding_diff` before/after must show the Kitimat place unchanged (all 12 on the west bank) and
   nothing else moving. A second case: none in the data today (the Nakina place has no tributaries; the book's
   `kitimat_river.r1` has `includes_tributaries: false`) — a synthetic test pins the other-bank and undetermined paths.
3. Deliver (`deliver.salmon` one-bank branch): the place's TRIBUTARY sections ride in their chains' `l` as any place
   (whole width: Closed for salmon all year, attributed to the west-bank row), no `bk`, no caveat; its own river's
   sections stay beside (`u`) with `bk`. A bundle build; the salmon diff shows exactly the 12 creeks going Open →
   Closed. RULINGS E28 amended with his two answers.
Cost: one atlas build beside the live one + parity, one reach run, one bundle/release build, then the 0.9.1 data
release. Step 3 alone (no side filter) would already close the 12 today, but would not honour "only tributaries on the
one bank side" for a future place — so it waits for 1–2.


## Built (lane L18, 2026-11-24 afternoon) — commits dc347175c, 8101dcd3d, 9eee990f3, a9b6a735b
- Atlas: every stream piece carries FWA's `LEFT_RIGHT_TRIBUTARY` (`StreamNode.left_right`; FWA's LEFT / RIGHT / NONE /
  UNKNOWN, refused otherwise) and `drawn_banks` (which side of its own line each compass word is, `common.bank_side`,
  one rule shared with the bundle, proved equal on 300 random lines).
- Reach (`reach.dfo_salmon.one_bank_tributaries`): a one-bank place keeps only the tributary systems whose root joins
  its stretch on that bank; the other bank → `tributary_other_bank` (out of the place), unreadable →
  `tributary_side_undetermined` (kept as before, reported); diagnostic `one_bank_tributaries`. Synthetic tests (other
  bank, a braid to both banks, FWA NONE, a stretch piece with no drawn answer, a pond on the way), 5 mutations caught.
- Delivery: the walk's tributaries ride their chains' `l` as any place (whole width, no caveat, no stripe); a chain is
  keyed by `speaks` too (the place's own card chain keeps its `n`). The bundle ships `p[lid].bk = {section: ±1}` for each
  section a bank place stands beside (`deliver.bank_side.stamp_payload`; a section beside two bank places stops the
  build; no side → reported, no cue).
- App: core decodes and checks `bk`; a `bank` colouring channel labels each such section "L|R" + the bank place's own
  chain (`bk`, fixed per release); the halves read the salmon day through the style (`slice` / `match`, no `in` scan);
  from z13; nothing on Standard yet. `tools/bank-cue.test.ts`, `salmonBank.test.ts` and three pinned app tests updated.

## The heavy gates (side builds in the lane's worktree, never the live data)
- Atlas (`pipeline.atlas.build --full`, 43 min): `build_parity` IDENTICAL (21,298 items, 4,612,858 sections, 11,393
  boundaries); `section_handles.txt` byte-identical; graph: 1,958,585 nodes / 1,548,408 edges, 0 nodes differing beyond
  the two new fields. 1,237,216 stream pieces stamped; 1,236,869 carry FWA's side. Kitimat stretch `drawn_banks` "R-"
  (west = left of the drawn line), creek 360639090:0 = RIGHT (west looking downstream).
- Reach (18 min): `binding_diff` "no binding changed"; all 369 DFO place rows identical; the new diagnostic: the Kitimat
  bank place keeps all 12 tributaries (west bank), none other-bank, none undetermined.
- Bundle (12 min): salmon per section vs the live bundle: exactly 12 sections differ — the 12 creeks, now with the
  west-bank place first in `l`: closed for every species on Aug 15 (was coho 4 / pink 2 / chum 2 open). The stretch
  unchanged (beside, `u`); `p` changed only by `bk` on the Kitimat (1234098: -1) and the Nakina (1218332: -1) places;
  the unmapped list identical once chains are resolved. Salmon head: +35 B gz (≈101,515 of the 110,000 gate).
- Web shots of the REAL wiring, `built-b-{light,dark}.png` (z12/13/14/16): the same app over the 0.9.0 release (no `bk`:
  draws as today — new app + old data) and over that release with the bundle's `p[lid].bk` in its salmon head (the only
  change; the creeks' closure arrives with the full data release, not shown). Old app + new data: the 0.9.0 parser checks
  only `p[lid].side` and never reads `bk`.

## RULINGS E28 amendment: in RULINGS.md E28 since 2026-11-28 (the owner's 2026-11-24 and 2026-11-27 words)

Proposed AGENTS rule 49 amendment, STILL PROPOSED and NOT APPLIED (E28 landed 2026-11-28 without it; AGENTS.md
unchanged): after "…not placed, it is an ordinary undrawn place, never widened." add
"Its TRIBUTARIES (a place whose words take them) are not beside: the ones joining its stretch on its bank ride their
chains' `l` like any place, across their whole width, with no `bk` and no caveat (T1029, owner 2026-11-24)."

## Q6 built (lane L18, 2026-11-24 evening) — commits 76b8ff39e, 1c2338823, 1ba481823
- Bundle: a synopsis rule with `side` ships its sections' side of the drawn line in the salmon head, `bs = {section: ±1}`
  (`deliver.bank_side`; today one: `kitimat_river.r1` → 1234098: -1). Core checks it (a non-empty map, sides ±1 only).
- App: the Standard map's `half` channel labels each such section `bb` = "L"/"R" (`bookHalves`); the profile paint draws
  that half `status.closed` + the closed cue, the other half the line's own colour, from z13 (look B, as Salmon).
- Cold start (1ba481823): the halves are read from the salmon HEAD alone (`WaterSource.salmonHead` = the loader's
  `salmon([])`, the head cached once and shared with a later Salmon read; `useBookHalves` → `MapProps.halves`, web and
  native channels). Before it, a fresh Standard map drew the half only after a visit to Salmon (the web reads the slices on
  the first Salmon press). Test: `useMapColouring.test.tsx` "the book's closed halves on a cold Standard map".
- Proof (`T1029-shots/built-q6-{light,dark}.png`, z13/14/16, Aug 15): the same app, a fresh browser profile per run, Salmon
  never opened; BEFORE over the 0.9.0 release, AFTER over it with the side bundle's salmon head, every `salmon-<r>` slice
  REFUSED at the network in AFTER (the web's background prefetch asks for them; none arrived): 1234098 wears `bb = L` and
  its west half draws closed. Note: the web's background prefetch (T253) fetches the salmon slices on a cold Standard map
  anyway; that is the cache warm-up, not a read for the map.
- Review of 1ba481823 (lane L18b): one path for web and native (BrowseHost → MapScreen → Map → both channel hooks); the
  head is decoded once per loader and through `withLiveSalmon` keeps `bs` (`...P`); `bookHalves` is cached per payload, so
  the map is handed the same object and nothing relabels per render; a failed read is reported by `useAsync`. No change.

## Review #112 (independent, 2026-11-24 night) and the fix round (lane L18b)
Output correct (the 12 creeks verified independently; nothing else moves). Findings and what was done:
- HIGH (fb32ed0b9): `stamp_drawn_banks` measured the atlas's EPSG:3005 METRES with the degrees rule (cos(lat) scaling).
  Re-stamping the side atlas (1,237,216 stream pieces, 53 s): north/south opposite on 20.0% and missing on 48.5% before
  the fix; east/west opposite 0.1%. Now every line is projected to EPSG:4326 in one batch, and both degree rules refuse a
  line in metres. Test through `stamp_drawn_banks` on 3005 lines (the Kitimat, a 59° N line whose east answer needs the
  per-degree scale); 4 mutations caught (no projection, reversed, unscaled, guard removed). Today's answers do not move:
  the Kitimat's word is "west" (the first character, unchanged "R"), the Nakina's north place has no tributaries.
  Re-proved on the re-stamped side graph: Kitimat 1234098 "R-" → "RL", the west-bank place keeps all 12 creeks (none
  other-bank, none undetermined) = the side reach run. NEEDS THE ATLAS RE-STAMPED: the 0.9.1 build rebuilds the atlas,
  which stamps with the fix; that build must show 1234098 `drawn_banks` "RL", the reach's `dfo_one_bank` in report.json
  `{places: 1, kept: 12, tributary_other_bank: 0, tributary_side_undetermined: 0}`, and the salmon diff = the 12 creeks.
- MED 3, W46 (9c561e10a, 94ba4543c: the check reads no node kind, T121): a graph.pkl without the bank fields read "" on every node and every tributary was kept silently:
  `require_bank_fields` now refuses it by name (`atlas_lacks_bank_fields`), only where a one-bank place has tributaries.
  The reach run prints every tributary kept with no side read (`!!   dfo <place> … KEPT with no side read`) and writes the
  tally to report.json (`dfo_one_bank`). Keeping one stays as built, a PROPOSAL (owner question 1 below). The CLI's print /
  report.json lines are not covered by a test (the tally function is).
- MED 4 (9c561e10a, 60ed7424e): the `resolve_all` wiring (`row["sections"] = sorted(kept)`) is tested through
  `resolve_all`; the phone's channel set is pinned to the web's (`one-colouring-engine.test.ts`; removing the phone's
  `bank` or `half` effect is now red).
- MED 2, a look: shown as owner question 2 (`review-cues-ab-{light,dark}.png`); he picked A, built (39eb40e28, below).
- LOW (9c561e10a, 60ed7424e): `keep = stem & bound`; `root_of` dropped; the bundle refuses a `bk` place whose own chain in
  `unmapped` is not exactly one (the app's decode refusal, now caught at build); the stream and lake layers are read ONCE
  for all one-bank places (was once per place; the book's half rules still read them once more: 2 passes, was 3).

### Owner questions from the review (for the coordinator to ask)
1. ANSWERED (owner 2026-11-27 ~23:55 MST, verbatim): "keep it closed (for trib rules i assume) but one thing to note we
   should add a thing that warns us if this is ever a thing". The ask: a tributary whose side cannot be read (FWA NONE /
   UNKNOWN, or joining on both banks), kept (closed) or left out? Reading (planning chat): stays closed as built, plus a
   build WARNING when one first appears. Built: `dfo_salmon.one_bank_unread_lines`, printed by the reach run and listed
   by the release checks (`release.one_bank_unread`; summary, `one_bank_unread.txt`, ledger; never a stop). No binding
   moves; today's reach run (2026-11-25): 1 place, 12 kept, 0 unread, so it is silent.
2. ANSWERED (owner 2026-11-25, shown `review-cues-ab-{light,dark}.png`, multiple choice, verbatim): "A: cues above the
   stripe". Built (39eb40e28): the closed cue (T377) and the issue stripe (T759) draw after the four bank layers, so a
   fully closed river reads closed across both halves without its colour; the gear edge (a wider line UNDER the stream)
   is drawn again over a bank stretch as two thin edges just outside it (`stream-gear-{fly,bait}-bank`,
   `line-gap-width` = the stretch's width, `paint.ts` `gearBankPaint`), on the edge's own sections and days. One style
   for web and native (`runtimeStyle` + the adapter contract). `tools/bank-cue.test.ts` pins the order and the edge
   (4 mutations caught, the bank layers last among them). Pictures of the real build: `T1029-shots/built-a-{light,dark}.png`
   (rows: before, A as shot, A built; Standard and Salmon on Aug 15, Salmon on Nov 15 when the whole river is closed;
   z14/z16). Not run on MapLibre Native (`line-gap-width` is data-driven there; the device walk).
