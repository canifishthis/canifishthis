# T1340 — Water facts: wrong-lake surveys and stray fish records reach the Info tab
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1340 | Water facts: wrong-lake surveys and stray fish records reach the Info tab | OPEN | — | build: fixes 1-5 in `pipeline/atlas/water_facts/` (lakes.py, species.py); owner: proposals A and B |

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

## Owner
- [ ] 2026-11-30 — Proposal A: OSM launches/marinas/piers next to a private parcel (within 30 m) are dropped today:
  295 points, 93 of them at 61 waters. A: keep them, flagged "possibly private" in the Info tab; B: drop as today.
  Default: A.
- [ ] 2026-11-30 — Proposal B: BC Parks camping reaches 109 lakes today (134 of 477 camping parks tied; 343 not:
  44 no polygon, 162 touch no lake, 137 touch several). A: every water inside the park or within 50 m of it shows
  "camping in <park>" (3,631 park-water pairs; 130 parks would reach 6+ waters); B: a distance from the campground
  point, if the BC Parks feed has one (not checked); C: as today. Default: A.
