# T1514 — A season block's head keeps one clean layout when its name is long

Status: IN REVIEW — owner: see ## Owner (check the season block head on rc.3); merged #801 #808 #810 #815

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1514 | the Rules season block head: name, source tag, date and the Open/Closed answer in a fixed layout at any name length | IN REVIEW | 744bfe20e, 520dda72b | owner: check the season block head on rc.3 |

Source: owner 2026-12-09, phone screenshot of Pitt River (Garibaldi Park boundary → Source) → Rules (0.12.0 Play
internal, versionCode 52), verbatim: "Formatting here is ugly." (marked: the "SALMON AND GAME FISH  B.C. SYNOPSIS"
row and the "✕Closed" under it).

What the screenshot shows (Android): "Dec 9" alone at the top right; the row "SALMON AND GAME FISH" + the outlined tag
"B.C. SYNOPSIS" fills the width, so the large "✕Closed" wraps to its own line at the right; "today" sits on another
line at the left; then the in-season pointer, the year bar. With a short name (Chehalis: "SALMON [DFO]" and
"✓ Open" on one row, earlier screenshot) the same head fits, so the layout only works for short names.

What to do:
1. One fixed head for every block, at any name length, at 360 dp and large text (T1418): e.g. line 1 the block's
   name with its source tag (wrapping inside its own column), line 2 the answer (✓ Open / ✕ Closed) with "today ·
   Dec 9" beside it, always in the same place. No floating date, no answer wrapping under the tag.
2. The tag's words checked against the source (T1512: a local closure is not "B.C. SYNOPSIS").
3. Pictures as options A-D (web first, then the phone); the ui-change skill; a layout test with the longest block
   name and tag. Rides with T1494 (the same Rules page clean-up) and T1513 (the notice above it).

## Owner
- [x] 2026-12-10 — Season block head (Q14: A name then answer / B two columns / C answer first) → "A is best but none of them feel polished". A's layout; a more polished look of it comes in round 2.
- [x] 2026-12-10 — Block head finishes (Q34, round 2: A name as heading / B small grey label / C answer on a band) → "maybe the big open or closed could live inline with the calendar? also if a calendar only has a single type (only closed or only open) then it doesnt need a legend because the big text says it. use these ideas to try again i didnt like any you sent". None; round 3 puts the big Open/Closed on the calendar line and drops the legend when the bar has one kind only.
- [x] 2026-12-10 — Answer on the calendar row (Q44, round 3: A answer at the bar's left / B at its right / C above today's mark; no key when the bar has one kind) → "it repeats date twice but it is same for all calendars. also big text loosk misaligned rn". None yet; round 4 drops the per-block date and aligns the big answer with the bar.
- [x] 2026-12-11 — Answer place (Q46, round 4: A answer at the bar's left / B at its right end / C above today's mark; no date in the blocks, answers in one fixed column, no key when the bar has one kind; `?p1514=`, proposal/0121-p1 85f0a88a3) → "(A) normally except for narrow phone where calendar is smooshed then it becomes 2 line design again (C).". A; when the bar would be squeezed (narrow phone, large text) the block falls back to C's two lines: answer above, full-width bar.
- [ ] 2026-12-11 — Check the built pick on the 0.12.1 internal rc (pictures in the PR); merge follows a second-agent review.

## Built (2026-12-11, lane L1 of the 0.12.1 sweep)
- built: name as a heading with its tag; no date in the blocks; the mark in its own space; answers in one column at the bar's left (A), above a full-width bar when the bar would get under 16 px a month (C); no key on a one-kind calendar. The mark is drawn, not said (a screen reader reads "Open"); the bar's label is unchanged.
