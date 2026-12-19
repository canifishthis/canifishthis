# T1352 — Depth: a deep spot drawn one colour too shallow where a line's gap is refused as a self-lobe

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1352 | Depth: a deep spot drawn one colour too shallow where a line's gap is refused as a self-lobe | OPEN | — | after 0.11.0: allow a self-lobe join only when it changes nothing outside its own gap; proof on Murtle, Shawnigan, Tatlayoko; plus T1296 leftovers D, E, F, H, I |

Release: future
Affects: data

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

## Merged in 2026-12-15 (T1599): T1296 — depth-chart leftovers (full text in tickets/archive/closed-2026.tar.gz: T1296-depth-charts-left-over.md)
1. D. Hand-adjusted charts where a refit scored better but moved far: 34 McKay, 35 Myles, 36 Neilson, 56 Fifteen Mile, 29 Osoyoos, 46 Rose Valley, 30 Prior. Show the owner each pair. Never touch 45 Og Lake.
2. E. Depth-line charts (70 to 79): no shore bend may touch them. 74 00176701 Kitsumkalum and 79 00295501 Mackill were bent before this was known: ask whether to put them back.
3. F. The PDF sheet matching (owner 2026-11-28: "make sure all info on the pdf matching is recorded too"). The pile counts in `sheet-match-breakdown/` (BREAKDOWN.md, sheets.csv, build_breakdown.py; planning notes, `T1188`) are stale against his 193 marks: rerun and record them. His rule: "yes my marks mean it is right and proven".
4. H. Band artefacts: the straight-edged 150-200 m wedge on Trout Lake 00150501 (a long gap in the 200 m line; "fix it by using the data better"), and any other odd band shape found. Look at a few of the 38 small lakes with over 5 % of band area filled by the thin-gap rule (`report.json` `thin_over_pct`). Depth-line vertices are 3,910,932 of a 4,000,000 gate: the next added chart needs the lines thinned or the gate re-argued.
5. I. Two small second pieces taken off their charts (no depth line falls in them): wbk:329657974 on 00130601 Wright Lake, wbk:329657984 on 00179701 North Cameron Lake. Owner 2026-11-29: "Drop both and add to ticket for the chart changes in next release". Put them back or rule them out in this release's chart changes.

## Owner
- [ ] 2026-12-15 — Delete the depth-chart review page (the artifact in Claude, with its Esri stills). On 2026-11-30 you said "keep artifact in claude for a few weeks to make sure we have no other use for it for a while"; the work it served (T1296) is closed. Say when it can go. (from T1296)
