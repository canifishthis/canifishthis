# T2200 — Lakes of one name side by side are one search result

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2200 | Lakes of one name side by side are one search result | IN PROGRESS | | The Mac's check on a phone, the second review, the merge of its pull request |

Release: this release
Affects: both apps

Source: the owner, 2027-01-02, on the 72 rows of Jennings Lakes: "for jennigns lakes or other simialr like oxbows we should only have a single results ? idk how to best to it but this is too much", "or collapse them in result".

## Owner
- [x] 2027-01-02 — Pick how lakes like Jennings Lakes show in search → "C: one result + "Show all 72 lakes"" (2027-01-02)
- [x] 2027-01-02 — Which release? → "i want it in 1.1" (2027-01-02)

## What changed
- Lakes of one name, each within 2 km of the next, are one row: "72 lakes · Skeena · 126 km W of Lower Post · MU 6-25". A tap lights and frames all of them; Open opens the biggest; "Show all 72 lakes" lists each by size, with its own Open.
- One row never hides a rule. Lakes are together only where the release gives them the same answer key and note, the same DFO salmon, the same year on the map and the same no-access land (`core/src/lakeGroups.ts` `lakeRulesKey`,
  `WaterSource.lakeRules`). Dina Lakes: one row for 14 lakes, one each for the two with their own rules. What is not read yet, or cannot be read, keeps every lake its row.
- On staging's r-320ad7c78d1a: 1,150 lakes become 290 rows; 19 names have neighbours that differ, 4 of them in salmon alone (Banks, Coquihalla and Taquat Lakes, Crane Ponds).
- A query that finds more than 16 such groups is a word half typed: nothing is read for it and its lakes keep their rows.

## Limits
- Private land, reserves and permit land are not compared: 28 of the 290 groups hold lakes that differ in them. No search row says them; each lake's own page does, but the group's Open goes to the biggest lake.
- Ponds and marshes of one name read "N lakes" too.
- Streams are not grouped. "Water near <town>" still lists each lake.
- A notice during the season is not compared (no search row shows one): each lake's own page does.
- On the website the first such search reads `regs-sid` and the region's salmon file; until they are in, the lakes show one by one.

## Test
`core/src/lakeGroups.test.ts`, `ui/src/hooks/lakeGroups.render.test.tsx`, `data/src/sql/drivers/lakeRules.test.ts`, `ui-native/src/SearchSheet.lakes.test.tsx`; on a release `tools/seo/lake-groups.release.test.ts`.
Mac: line 84 of [the cloud page](T1600-files/cloud-mac-checks.md).
