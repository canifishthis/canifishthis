# T1503 — Offline maps and the save page say how much satellite the user can still save

Status: IN PROGRESS — left (Claude): device pictures of the bar and the km left (satellite place, Space card, Offline maps), on rc.3; merged #799 #813

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1503 | Offline maps and "Save satellite for offline" show how much is left of the user's maximum | IN PROGRESS | — | Claude: device pictures of the bar and the km left (satellite place, Space card, Offline maps), on rc.3 |

Source: owner 2026-12-09, verbatim: "Also offline maps and the pages for downloading more on a river should say how
much out of a user's maximum is left that they can download."

The maximum today: the map engine's limit, 750 unique tile packs over every saved region (`PACK_LIMIT`,
`app/packages/core/src/corridorSave.ts`; Mapbox's terms, T1411-files/corridors-save.md). Close-up costs about 0.24
packs per km of river, so 750 packs hold roughly 3,000 km of Close-up river (corridors-proposal.md); overlapping
corridors share packs. Today the screens show no figure; the save window only refuses past the limit, and a warning
near it was planned (not pictured).

What to do:
1. One number, in plain words an angler reads (not "packs"): how much is used and how much is left, e.g. "About
   2,950 km of river left to save (Close-up)" or a bar with "4 % used". Phone storage free, when it is the tighter
   limit, says so instead. The same figure from one function on both screens (W46: one path).
2. Where: Offline maps (beside the saved corridors, T1501 item 4) and the save page (T1502's block), updated by the
   estimate of the part being chosen before Download (what is left after this save).
3. Pictures first (phone only, corridors never on the web): 2-3 looks as options A-D. Tests: the figure from
   `PACK_LIMIT` and the saved packs, the after-this-save figure, the near-limit and over-limit words.

## Owner
- [x] 2026-12-10 — Satellite save block (Q5, Today / A card with words / B strip with a bar / C card with bar and words; phone, branch `proposal/0121-p4`) → "this is hard it feels like the map tab mainly used for navigation is doing too much and it is taking up too much space so the map is small etc... I like the look of card with bar. however it should live inside the actually satellit save section instead. right now where to save satellite feels kind of hidden. I think we need to fgure out a more natural place for that menu that is easier to get to and easier takes up less of the important relastate." The C look, but inside the save section, not on the Map tab; a more natural, easier-to-reach place for saving satellite that takes less room: new options in round 2.
- [x] 2026-12-10 — Where saving satellite lives (Q29, round 2: A download button on the map / B a row in Layers / C one short row in the card) → "map button and in layers maybe?". A and B both lead to the satellite place, which shows the % bar and the km left (the C card).
