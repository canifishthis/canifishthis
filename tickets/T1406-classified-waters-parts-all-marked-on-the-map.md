# T1406 — Every Classified Water part is drawn on the map, not only named in words
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1406 | Every Classified Water part is drawn on the map, not only named in words | OPEN | — | all (Claude) |

Release: next release
Affects: data

Source: owner 2026-12-04, answering T1343's rule question 16 (the licence note for a part the map cannot show yet):
"this needs a closer look in future all classified waters should be properly marked. but A is good".

Today the Licence tab says, for a part of a water the map does not draw ("not yet mapped", `H.not_yet_mapped` in
`app/packages/core/src/regs/licence.ts`): "In one part of this water · {part}: you need {licence} to fish." with a
note that the map does not show that part yet. The angler must work out where that part is on their own.

## Work
1. List every Classified Waters requirement in the current release whose part is not drawn (count, waters, regions).
2. For each, find why: no line in the Freshwater Atlas for the part, a part named only in words ("upstream of the
   falls"), or a split the pipeline does not make yet. Group them by cause.
3. Draw what can be drawn (the same split path as other parts; no parser run, A1). Report the rest with the cause.
4. Same check for other licences and stamps given only "in one part" (`not_yet_mapped`).

## Acceptance
Every Classified Water part that the book places on a line the map has is drawn and coloured on the map. The rest
are listed with the reason. A test pins the count of undrawn parts so it can only fall. Size: M. Owner: the list.
