# T1407 — The "Fishing more than one water today?" sheet on the cross-region kokanee totals
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1407 | The "Fishing more than one water today?" sheet on the cross-region kokanee totals | OPEN | — | all (Claude) |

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
