# T1340 — Water facts: wrong-lake surveys and stray fish records reach the Info tab
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1340 | Water facts: wrong-lake surveys and stray fish records reach the Info tab | OPEN | — | fixes 1-5 built, in review; left (Claude): proposals A (keep, flag "possibly private") and B (camping by distance from the campground point) as the owner picked |

Source: owner 2026-11-30, on how the Info facts match a water: lake surveys "sometimes one item goes multiple lakes for
a survery thta covers afew ? ... just be careful"; fish seen "we need to look at the matching"; "have an agent look into
it then write a ticket if it finds any issues". A read-only audit of the 11-30 facts sidecar (its rerun of the matchers
reproduced `report.json`'s counts; scripts kept beside the T1333 chat's memory notes, `night-notes-t1340-facts-audit/`).

## Findings
- **Lakes: his worry does not happen.** No survey lands on more than one lake; the 29 surveys of a group ("X Lakes", a
  reservoir) are not used; no lake item is several FWA lakes; the 85 name differences are renames (Chilko → Tŝilhqox
  Biny). But 39 of 2,999 shipped max depths come from a survey whose own area (and shore length) is 3× or more off the
  lake it landed on: wrong lake (Lho Lakes, North 0.18 ha given a 126 ha, 33 m survey; Frog Lakes 2.5 ha given 322 ha,
  45.5 m), or a pre-dam survey (Kinbasket 99 m from 1963; Natalkuz 1951).
- **Fish seen: sound on 28 well-known waters** (every listed fish has a record named for it or within 500 m), except:
  - 1,519 stream records went to a water holding under 25% of the record's watershed code (unnamed-creek fish on the
    named river: 259 on Iskut River); 125 water/species pairs rest only on such records.
  - About 209 records in 18 name pairs went to a different named water (Mandale Slough → Windebank Creek 98); judged by
    name only, some may be aliases.
  - A code shared by several waters goes to one: all 222 Chilliwack/Vedder records go to Chilliwack River (139 lie
    nearer the Vedder, which shows no fish); 51 such codes province-wide (628 records).
  - Lake ties go to the lowest id: 31 of 191 tie records are over 1 km away (Nechako Reservoir → Intata Reach).
  - `norm` drops accented letters ("Hautête" → "haut te"): 7 records move.
  - 5,883 shippable records have no code (or FWA lacks it) and are dropped; in a sample of 800, 373 have a same-named
    atlas water within 200 m.

## Work
1. Drop a survey whose own area and shore length disagree with the lake by more than 3× / 2×; count it in the report.
2. Stream records: the code is a gate, then the candidate whose own line is nearest the point; drop a record when its
   water holds under 25% of the code AND the point is over 200 m from it.
3. Lake ties: the nearest candidate polygon, not the lowest id.
4. Fold accents in `norm` / `same_name`.
5. (Optional) A record with no code goes to a same-named water within 200 m.
Each fix: the facts stage on a side build, the table diff by water, the moved rows listed. Depends: T1332. Size: M.

Release: owner 2026-11-30 put this in 0.11.0 with T1325 and T1350 ("Safety + polish"), first.

## Built (2026-11-30)
All five, on the live atlas (`full`, handles `dbccce48`), the lakes and species builders beside the shipped sidecar
(27 s, 1.7 GB: not a heavy job). Tests: `test_water_facts_lakes.py`, `test_water_facts_species.py` (the species
fixture is now real GeoPackages with R-trees).
1. Lakes: 74 matched surveys of another size are not used (`match.size_disagrees`; an area of 99,999 ha or more is
   the layer's placeholder, never judged); max depths 2,999 -> 2,966; 45 lakes change (Frog Lakes, Lho Lakes North, Kinbasket 1963, Natalkuz 1951, Upper Campbell 1951, Fellers, China ...;
   Johnson Lake's 13.1 m 1964 survey of a 13 ha lake gives way to its 1960 one, 58.8 m). Borderline but inside the
   rule: Indianpoint Lake (513 ha; survey 125 ha, perimeter 0.41x) loses 31.1 m. Found on the way: with the 1963
   survey gone, Kinbasket's 1980 mean of 580 m surfaced; a mean over 520 m is now a sentinel (3 dropped).
2. Streams: the code gates, the nearest line of the code picks (42,518 records); the named water wins when it is
   within 200 m (a confluence point: 215 records, Stamp/Somass, Clore/Zymoetz, Stave/Ruskin). Records on a water
   holding under 25% of their code and over 200 m from it are dropped (1,887; a record naming that water is kept).
   Vedder River gains its 13 fish; the lower Fraser sloughs and side channels (Maria, Matsqui, Herrling Island) gain the records lying on them (within 100 m of
   the slough, 1-5 km from the river they name, under that river's code).
3. Lake ties: the nearest polygon (261 records, lakes and wetlands).
4. Accents folded in both matchers' names, and ł ø ʔ (Hautête Lake gains 4 fish).
5. No code, with a name: the same-named water within 200 m (866 records, 854 of them lake records whose identifier
   FWA lacks). A record with no name stays unmatched (the audit's sample counted nameless ones too).
Fish seen: 155 waters change, 149 rows lost, 247 gained; stream waters with fish 5,982 -> 6,009, lakes 3,536 ->
3,545. Second review (Opus, 2026-11-30): no blockers; its two should-fixes (placeholder areas, a record naming its
water) and two nits (ł ø ʔ, a test of the size filter's order) are in. The moved rows, water by water, are in the PR.

## Owner
- [x] 2026-11-30 — Proposal A: OSM launches/marinas/piers next to a private parcel (within 30 m) are dropped today:
  295 points, 93 of them at 61 waters. A: keep them, flagged "possibly private" in the Info tab; B: drop as today.
  Default: A. → "A: keep, flag 'possibly private' (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Proposal B: BC Parks camping reaches 109 lakes today (134 of 477 camping parks tied; 343 not:
  44 no polygon, 162 touch no lake, 137 touch several). A: every water inside the park or within 50 m of it shows
  "camping in <park>" (3,631 park-water pairs; 130 parks would reach 6+ waters); B: a distance from the campground
  point, if the BC Parks feed has one (not checked); C: as today. Default: A. → "B: distance from campground" (2026-11-30)
