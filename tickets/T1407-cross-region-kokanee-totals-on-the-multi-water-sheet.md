# T1407 — The "Fishing more than one water today?" sheet on the cross-region kokanee totals
Status: DONE (7de9af71e, 5c56b5b0b; built 7de9af71e, the owner's pick A of 2026-12-07 with his two-region answer; phone pictures to come in the coordinator's batch)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1407 | The "Fishing more than one water today?" sheet on the cross-region kokanee totals | DONE | 7de9af71e, 5c56b5b0b | — (phone pictures: the coordinator's batch) |

Source: the check behind T1343's rule questions 8-10, 2026-12-04 (the owner: "sometimes a water has a bigger total
then the region think region 4 bass"). In release r-cb33c6f1a341 the sheet (`app/packages/core/src/regs/sheets.ts`
`multiSheet`) shows on two cross-region rows: "Regions 4 and 7A" kokanee 10 and "Regions 4 and 8" kokanee 5, while
Region 4's own kokanee daily quota is 15. Its words (being reworded in T1343) say the 10 or the 5 is the limit for the
whole day across those regions. It is not known yet which waters carry these rows, so it is not known whether the
sheet says something false on any of them.

## Work
1. Find the waters whose kokanee row is "Regions 4 and 7A" or "Regions 4 and 8" (release rows, then the book's text).
2. Read what the book says for them (quote the page): a shared quota for waters on a boundary, or a total across
   both regions.
3. If the sheet's words are false for any of them, fix the words or the sheet's condition (`grouphead.ts`
   `across`), with a test on one of those waters.

## Acceptance
For each of those waters the sheet is either right with the book quoted, or not shown. Size: S. Depends: T1343's
new sheet words merged.

## Owner (2026-12-07)
- [x] Words (picture `T1411-files/step5-a/T1407-*.png`) → "A: three lines": "In one day, you may keep up to 15 whitefish from all waters in Region 2 together." / "At each water, also keep to that water's own daily limit." / "Possession limits are a different rule." The facts check for the two cross-region kokanee rows is still owed before it ships.
- [x] 2026-12-07 — The facts check (below) finds line 1 false on a two-region total (Kinbasket Lake: "up to 10 kokanee from all waters in Regions 4 and 7A together"; Region 4 alone allows 15). How should the sheet read there: name the stricter region's number for this water, not show, or keep the three lines? → asked again more simply ("im confused here say it more simple"); answer: "A: Talk about this lake": on a two-region row, line 1 reads "On this lake: up to 10 kokanee a day." (the water's own number, nothing about other waters); lines 2 and 3 of the pick stay; one-region rows keep the picked three lines.

## Facts check (2026-12-07, T1411 step 5 lane A): the picked words are NOT shipped
Release r-cb33c6f1a341, read with `pipeline.deliver.store.release.province_store` (rows → frames → part keys → waters):
- "Regions 4 and 7A", kokanee 10: ONE water, Kinbasket Lake `wbk:328961767` part 0 (MUs 4-34 to 4-40 and 7-2). It takes
  both regions' tables (RULINGS Z4): Region 4 "Kokanee: 15 (none from streams), no more than 5 over 30 cm" (p.34) and
  Region 7A "Zone A Daily Quotas ... Kokanee: 10 (none from streams)" (p.58); the stricter 10 binds. Its own Region 4 row
  (p.37) prints no kokanee rule. Not a "Zone A rule across Regions 4 and 7A": Zone A is Region 7A's table.
- "Regions 4 and 8", kokanee 5: no named water; unnamed wetlands on the Region 4 / 8 line. Region 8 "Kokanee: 5 (none
  from streams)" (p.68) against Region 4's 15.
- The book on quotas: "Daily quota… the maximum number of fish of a given species, group of species, or size class that
  you may retain in one calendar day." (p.8); "Quotas are not cumulative: you cannot possess a quota from each region
  that you fish. As a general guideline, never have in your possession while at or near any lake or stream, more fish
  than the allowable quota for that lake or stream." (p.9).
- Finding: picked line 1 would read "In one day, you may keep up to 10 kokanee from all waters in Regions 4 and 7A
  together." The book does not say that. Zone A's 10 is Region 7A's quota; a Region 4 water alone allows 15 kokanee. So
  the line is false (too strict) on Kinbasket Lake, and the same on the 4 / 8 wetlands ("5 ... in Regions 4 and 8").
  Lines 2 ("At each water, also keep to that water's own daily limit.") and 3 ("Possession limits are a different
  rule.") are true there. Today's words carry the same fault ("This water uses Regions 4 and 7A's limit: 10 kokanee a
  day, counted across your whole day in Regions 4 and 7A."); on one-region totals (the Vedder's 15 whitefish in Region 2)
  the picked words are true.
- For the owner (to ask): on a total drawn from two regions' tables, should the sheet (a) say "On this water: up to 10
  kokanee a day, the stricter of Region 4's 15 and Region 7A's 10", (b) not show, or (c) keep the picked three lines
  everywhere? Then the words are built (`sheets.ts` `multiSheet`, `words.ts` `MULTI_*`), with a test on Kinbasket Lake.

## Built (2026-12-07, after the owner's answer)
- `core/src/regs/sheets.ts` `multiSheet`, `words.ts` `MULTI_*`: a one-region total reads the picked three lines (the share
  line between, unchanged); a total drawn from two regions' tables (the store's `scope.both`) reads "On this lake: up to 10
  kokanee a day." ("On this water: ..." off a lake), then lines 2 and 3. "Each person has one limit each day ..." is gone.
- Tests: `t481.test.ts` (whole sheets: one region; two regions on a lake and on a wetland), and on the live release
  `conformance/src/regs/t1407.release.test.ts` (Kinbasket Lake: "On this lake: up to 10 kokanee a day."; the Vedder:
  "In one day, you may keep up to 15 whitefish from all waters in Region 2 together.").
- A two-region row shows no share line ("No more than ... may come from ..."): it talks about other waters (review of
  #695; no live row has one). The lake / water word reads the page's own kind (item, else key), as the page noun does.
- Pictures (Kinbasket Lake, Kokanee sheet, Dec 7, web 900 and 390, light and dark): `tickets/T1411-files/step5-built/before-T1407-*.png`,
  `tickets/T1411-files/step5-built/after-T1407-*.png`.

## Follow-up (2026-12-08, batch 4 Android proof)
The fish sheet's "How this was decided" answer line still said "So: 10 a day here, for all of Regions 4 and 7A
together." on Kinbasket Lake (picture from the Android run): the same false claim, built by `decided.ts` `poolResult`.
On a two-region total (`scope.both`) it now says the water's number only ("So: 10 a day here."), as the owner's
"A: Talk about this lake". Test on the live release: `t1407.release.test.ts` (fails without the fix).
