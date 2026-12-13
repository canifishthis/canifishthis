# T1494 — The water's Rules page head is redesigned (name, day, sun times, part, tabs on one line); no small group headers

Status: IN REVIEW — owner: see ## Owner (check the Rules page head on rc.3); merged #801 #815

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1494 | Rules page: a new page head (name, day picker, sun times, part, other parts, tabs on one line); no group headers | IN REVIEW | 744bfe20e, 520dda72b | owner: check the Rules page head on rc.3 |

Source: owner 2026-12-09, on a phone screenshot of Chehalis River (Rules tab, 0.12.0 Play internal, versionCode 52),
verbatim: "Add ticket for 0.12.1 that removes the little headers in the specieis table in image here and also fixes
the tab appearance it used to be one line and look better we can revise it to actually look good."

What the screenshot shows (Android, phone width):
- The tab row "What you can keep / Gear / Methods / Licence" wraps: Licence sits alone on a second line. Each tab is
  a boxed button; the picked one has a purple border and a check. It used to fit on one line.
- "Species and limits" has a small header per group: a fish icon + "SALMON", and a fish icon + "GAME FISH", each
  above the rows (Salmon; Trout and char, 2 a day). The owner wants these little headers gone.

Owner 2026-12-09, later, on Pitt River (Pitt Lake → Garibaldi Park boundary), marking the whole head from the
name to the tab row, verbatim: "I really hate the look of this area". That head today: the water's name at the left,
"■ Today ⌄ / Dec 9" at the right, the sunrise / sunset times under it, the part's line ("Pitt Lake → Garibaldi Park
boundary"), "Other parts of this water have different rules ›", then the boxed tabs (What you can keep, Gear,
Methods on one line, Licence wrapped alone). So the work is a NEW DESIGN of the whole head, not a tidy-up.

What to do:
1. Drop the group headers in Species and limits (`app/packages/ui-native/src/regs/KeepBlocks.tsx` and its web twin).
   The rows keep their own fish picture and name; check nothing else reads the group (tests, the DFO / B.C. marks).
2. The whole head redesigned (owner: hates its look): the name and the part read as one title, the day picker and
   sun times placed so they do not float, the other-parts link and the tabs in one clear order; the tab row on one line at the narrowest phone we support (360 dp) and on the web, in the large-text setting too
   (AGENTS: ESL readers, bad eyes): a revised look, not the old one back. Load the ui-change skill (AGENTS 34c).
3. Pictures before building: web first (owner 12-05), 2-3 looks as whole options A-D, then the phone after his pick.
   Both engines' screens (web and phone) get the change.

## Owner
- [x] 2026-12-10 — Rules page top (Q13, web 390/360@130%/1280, branch `proposal/0121-p1`: A day bar + joined tabs / B day box right + boxed tabs / C plain day line + underlined tabs) → "C: plain day line, underlined". C (first tab "Keep").
- [ ] 2026-12-11 — Check the built pick on the 0.12.1 internal rc (pictures in the PR); merge follows a second-agent review.

## Built (2026-12-11, lane L1 of the 0.12.1 sweep)
- built (C): the part under the name in ink, one plain day line ("Today, Dec 10", sun times at its right), the tabs as words on one line with an ink bar under the picked one, first tab "Keep"; no SALMON / GAME FISH headers in the species list. The desktop side column is unchanged. The tabs grow from their words (a lone tab keeps a quarter of the row), so "Methods" is never cut at 320 px and 130 % text; the sun times sit outside the day's press, said as their own sentence.
