# T1352 — Depth: a deep spot drawn one colour too shallow where a line's gap is refused as a self-lobe

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1352 | Depth: a deep spot drawn one colour too shallow where a line's gap is refused as a self-lobe | OPEN | — | after 0.11.0: allow a self-lobe join only when it changes nothing outside its own gap; proof on Murtle, Shawnigan, Tatlayoko |

Source: owner 2026-11-30 on the T1296 pictures (`T1296/diag-2026-11-30/selflobe/selflobe_phone_sheet.png`), "Ship as is, fix after"; review `T1296/reports/review-depth-freeze.md` finding 1; corpus count `~/dev/personal/T1296-side/selflobe/selflobe.jsonl` (lane R, code 5d851b329).

The band producer (`pipeline/bathymetry/depth_bands.py`, ring analysis) refuses a gap join that closes a piece on itself
over 15 % of its length (`SELF_JOIN_MAX_SHARE`, from the spec prototype). On a short deepest ring a label gap is often
over 15 %, and when a shallower line reaches into it the shallower band paints into the hole. Corpus: 295 refused
self-lobes on 139 charts; 27 on 23 charts have a shallower vertex in the gap; 15 on 12 charts change the bands (32,010 m2
misbanded, 13,627 m2 shallower). Real wedges: Murtle 00191901 (1,559 m2 inside the 9 m line), Shawnigan 00205801
(2,283 m2, same colour step), Tatlayoko 00220701 (8,720 m2 inside the 91.4 m line painted 60-90 m; 26,692 m2 moved in
all). Allowing the join outright fixes Murtle and Shawnigan but re-pairs Tatlayoko's other ends: about 18,000 m2 newly
too shallow (6,068 m2 beside the join + an 11,904 m2 pocket 1.1 km away; the picture run,
`T1296/diag-2026-11-30/selflobe/selflobe_pictures.py`).

Same class, found 2026-12-01 (review `T1296/reports/review-final-A-B-C.md`, A): on a small deepest ring the join
across the gap where the chart prints its number is refused as a LENS (`depth_bands` LENS_WIDTH_M), so the ring stays open and
a wedge of the shallower band cuts into it (Douglas 00255901, Pigeon #1 00158501, Dunlevy 00026601). Every deepest
part is kept since 7308b92a5 (owner: "Always keep the deepest ring"); the wedge inside is what remains.

## Work
- Allow a refused self-lobe join only when a shallower line reaches into its gap AND allowing it moves no band area
  outside the gap's own lobe; otherwise keep the refusal (Tatlayoko stays as today unless its re-pairing is understood).
- Close a small ring's label gap even when the join is a lens, if that closes the deepest level's own ring.
- Turn `test_owed_review_finding_1_...` (it pins today's wrong answer, 88,000 of 160,000 m2) into the right answer.

## Acceptance
- The `_notched` fixture's open 10 m band is 160,000 m2; Murtle's and Shawnigan's lobes band as their deep side; Tatlayoko
  moves no more than its own lobe; a side placed set diffed against the 0.11.0 one changes only the listed sheets.

Depends: 0.11.0 shipped (T1351). Size: M. Owner: yes (pictures of the result before it ships). Default: today's rule.
