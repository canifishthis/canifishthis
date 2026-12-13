# T1496 — A salmon's Sources sheet reads cleanly: only what the rule needs, no repeated text

Status: IN REVIEW — owner: see ## Owner (check the salmon Sources sheet on rc.3); merged #801 #815

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1496 | the salmon Sources sheet: less text, only the lines behind this fish's rule, no repeats | IN REVIEW | 744bfe20e, 520dda72b | owner: check the salmon Sources sheet on rc.3 |

Source: owner 2026-12-09, on a phone screenshot of Chehalis River → Chinook salmon → Sources (0.12.0 Play internal,
versionCode 52), verbatim: "For salmon the source page is very text busy too and should be cleaned up For 0.12.1".

What the screenshot shows (Android):
- Under "Where each rule comes from" → "DFO NOTICES": "Region 2 · Chehalis River" quotes the whole DFO place block
  with its `|` separators (chinook, coho and chum rows, "— FN1122"), though the sheet is about chinook.
- "Region 2 Lower Mainland · page header" quotes five sentences. The "adult chinook" definition appears TWICE (once
  for the Fraser, Chehalis, Chilliwack/Vedder and Capilano, then again for the Chehalis alone): a repeat in the data or
  in how the header notes are joined (`app/packages/core/src/salmon.ts` `sourceHeader`, the group per page header).
- Each group ends with the same link "DFO notices, Region 2 Lower Mainland ↗".
- At the top, a line ("Here, today") is cut off under the Identification / Sources tab bar.

What to do:
1. Find why the "adult chinook" sentence is quoted twice and fix it at its cause (W46).
2. Quote only the lines behind this fish's rule (the chinook rows and the header notes the card's lines use), not
   the whole block; keep the words as DFO printed them (a source is a quote, never reworded), without the `|`
   table separators if the owner picks that. One link per source page, not one per group.
3. Fix the line cut off under the tab bar.
4. Pictures first: web first (owner 12-05), 2-3 looks as whole options A-D, then the phone. Load the ui-change
   skill (AGENTS 34c). Plain words for ESL readers. Rides with T1494 (the same Rules page clean-up).

## Owner
- [x] 2026-12-10 — Salmon Sources (Q16: A this fish's rows, no bars / B bars kept / C one group per DFO page) → "all of these are a giant wall of text some should be hidden we need to make it nice and easy to read otherwise no one will and it is useless." None; round 2 hides most of it behind folds and keeps a short, easy-to-read first view (the sources stay word for word).
- [x] 2026-12-10 — Sources first view (Q35, round 2: A this fish shown, region notes folded / B all folded / C summary + one fold) → "B: all folded". B: every source is one folded row; DFO's words unchanged inside; the repeated adult-chinook sentence shows once.
- [ ] 2026-12-11 — Check the built pick on the 0.12.1 internal rc (pictures in the PR); merge follows a second-agent review.

## Built (2026-12-11, lane L1 of the 0.12.1 sweep)
- built (B): each DFO source one folded row with a plain summary line outside DFO's words; inside, this fish's rows (bars said " · ") and the region notes; a header note another note holds whole is said once (`saidOnce`, the adult-chinook repeat).
