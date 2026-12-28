# T1931 — Facts of a river that leaves B.C. say "at the B.C. border"

Status: IN PROGRESS — the words are built 2026-12-25 and wait for the 1.1.0 data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1931 | Facts of a river that leaves B.C. say "at the B.C. border" | IN PROGRESS | fix(T1931) | the data build; a look at the lines outside B.C. on the Conditions and Facts maps |

Release: this release
Affects: both apps

Source: findings page, q-words-96. T1869 counts a river's km from its real mouth; two facts still said "at the mouth" for the place where the river leaves B.C.

## Owner

- [x] 2026-12-25 — q-words-96, change "at the mouth" to "at the B.C. border" on rivers that leave B.C.? → **yes, "Also why is there an entry for outside bc.. should have no
  outside bc lines or cards for them or way to select them .. only thing allowed would be a connector line on map that is unclcikable"** (his findings page).

## What changed
- "Water in August" and "Elevation" say "at the B.C. border" on a river whose mouth is outside B.C. (`outsideKm`, T1869). Every other river keeps "at the mouth".
- The parts outside B.C. themselves (list, taps, links, gauges, saved places) are taken out for all tabs by the thread that fixes spots and search.

## Test on the Mac
None of its own. After the data build, Facts of the Similkameen River say "at the B.C. border" beside the August water and the elevation.
