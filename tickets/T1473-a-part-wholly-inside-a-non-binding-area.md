# T1473 — A part wholly inside a non-binding area is named by two boundary ends

Status: IN PROGRESS — owner's pick built (#1021, reviewed); left (Claude): Will Creek's "km 17.6 → km 17.6" (below)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1473 | A part wholly inside a non-binding area is named by two boundary ends | IN PROGRESS | 4102c0198 | Will Creek (item 9306 p2, polygon@km17.6) "km 17.6 → km 17.6" (below), not looked at |

Release: this release
Affects: data, both apps

Source: the 0.12.0 names review (T1191, 2026-12-09). Twelve parts that lie wholly inside an area whose rule does not
bind them changed from 0.11's "Within <area>" to "<area> boundary (km a) → <area> boundary (km b)": Mackin Creek and
Taylor Creek (Camp Chilcoten), Page Creek (Naval Radio Section Aldergrove), Blaney Creek (Codd Wetland Ecological
Conservancy Area, Blaney Bog Regional Park Reserve), Tod Creek (CFB Esquimalt - Heals Rifle Range), and others. The
composer says "Inside <area>" only where the area is why the part exists (`namingArea`: in whole AND binds).

## Owner (2026-12-09)
- [x] 2026-12-09 — Which wording for these 12? → "As built but add as ticket to investigate this across all streams like this" (2026-12-09)
- [x] 2026-12-16 — How the parts with both ends on one area's boundary, lying wholly inside it, read (shown Page Creek:
  today / A "Inside <area>" / B "Inside <area> (km a–b)" / C "km a → km b (in <area>)") → "say inside if it is onyl one
  on that stream inside it if multiple parts are then use current name" (2026-12-16)

## Work
List every part, over the whole release, whose two ends are the same area's boundary (or that lies wholly inside any
area that does not bind it): how many, which areas, what each reads now. Propose the wording as options A-D with
pictures (web first), the owner picks. Size: S-M.

Also seen in the same review: Will Creek part 2 reads "km 17.6 → km 17.6" (both ends river-polygon ends at one km); one
case, look at it with these.

## Built (1.0.1 lane C, 2026-12-16)
- `core/src/place/compose.ts` `loneInsideArea`: a stem part whose two ends are one area's boundary, lying wholly inside
  that area whose rule does not bind it (no-access land, `why: area`), says "Inside <area>" when it is its water's ONE
  part wholly inside that area; with several, every one keeps today's "<area> boundary (km a) → <area> boundary (km b)".
  A binding area already said "Inside" (design rule 4), unchanged. App only: no data change; web and phone share it.
- The 78 parts of r-b533cb47afd5 with both ends on one area's boundary: 17 change (Mackin Creek, Page Creek, Taylor
  Creek, Blaney Creek x2, ...); 61 keep: 46 already "Inside" by a binding area (Fort Nelson River, Kootenay River), 14
  outside the area between its boundaries (Beaverfoot River, Kulaht Creek), 1 not its own area's part (Hitchie Creek).
  None of the 78 has a second part inside the same area (Meldrum and Riske Creeks do, but not with both ends on it).
- Tests: `compose.test.ts` (one part inside, two parts inside, outside between boundaries, one end only), mutation-proved.
- Review of #1021 (Opus, merge): two tightenings, still 17 of 78 on the live data. The ends must name the `why` area
  itself (their words start "<area> boundary"); a part only PARTLY in the area counts towards "multiple parts". Filed
  for 1.0.2: T1612 (the header counts raw parts, the map counts parts after `mergeNav`).
