# T1411 step 5 (Small UI), wave A: T1379, T1380, T1407, T1075, T1100 (PROPOSAL, NOTHING BUILT)

Pictures are the web app at 900 px wide, light theme, made from throwaway edits that are reverted (not on any branch).
Pictures are in `step5-a/`. Web first (owner 2026-12-05): no phone pictures yet. Words follow "app words plain for ESL".
All five tickets change what a reader sees. T1379 is a spot page, which the shipped web does not have
(`spotParts.web.tsx`): its pictures come from the store-shots web build, which draws the phone's spot code.

## T1379 The tapped forecast day shows it is picked (spot page)
What is wrong today: the ring on a day tile means "best day" (`nextDaysState` sets `on: d.best`), so a tapped day gets
no mark at all (`step5-a/T1379-today.png`: Wed tapped, the ring stays on Today). The other day pickers ring the picked day.
Also needed in every option: `aria-selected` on the tapped tile (the Conditions picker uses `aria-pressed`).

- **A (recommended): the ring follows the tap.** The picked day gets the ink ring and bold name, as the Conditions
  picker does. Before any tap the ring is on the best day, as today. Why: it is the one look the app already has for
  "this day is picked", no new part. Changes from today: after a tap the ring moves off the best day, and nothing then
  marks the best day except the sentence above. `T1379-A.png`.
- B: ring stays on the best day; the picked day gets a thick accent bar under its tile. Two marks, so both facts
  stay visible, but it is a new mark and the bar is easy to miss. `T1379-B.png`.
- C: A, and the reasons below sit in a bordered card titled with the picked day ("Wed"). Ties the tile to its words.
  One more box on the page. `T1379-C.png`.

## T1380 Glossary page buttons and Sources words
Owner already decided the Sources part on 2026-12-03: one joined list. This asks only how the joined list looks.

### Glossary page references (a term's "B.C. Synopsis p.80 ↗")
Today the link is small inline text (`T1380-glossary-today.png`). The "highlight" the reader asked for is the one the rules
text uses: the Synopsis opens with the entry's row marked (`box`). The glossary does not pass it today; building any option
below also passes it where the page has one. That cannot be shown in a picture.
- **A (recommended): a bordered button per page, 44 px tall, "p.80 ↗" under the plain label "B.C. Synopsis".** Why: a visible
  frame says "you can press this", and pages sit side by side. Changes from today: text link becomes a square framed button. `T1380-glossary-A.png`.
- B: one full-width row per page, "Open B.C. Synopsis p.80 ↗", hairline frame. Longest to read, easiest to hit. `T1380-glossary-B.png`.
- C: a filled accent button "Open p.80 ↗" with the line "Open the page in the Synopsis. The words are marked." Loudest;
  new words (rule 33 whole-string test). `T1380-glossary-C.png`.

### Sources: one joined list (the Licences list takes over; the first list and its duplicates go)
Today: `T1380-sources-today.png` (top). Every option keeps Fish pictures credits and the Privacy link.
Not shown and needing a home in any option: the Synopsis edition line and the Map tiles version, now in the first list.
- **A (recommended): grouped by publisher.** A heading per publisher ("Province of British Columbia", "Fisheries and
  Oceans Canada"...), its sources under it, publisher line not repeated. This is the owner's pick from 12-03 as worded.
  `T1380-sources-A.png`.
- B: one flat list, A to Z by source name, publisher on each row. Shortest rules, hardest to scan by publisher. `T1380-sources-B.png`.
- C: one list under topic headings (The rules, The map, About each water, Rivers and weather, Pictures and icons). Topic
  names are new words. `T1380-sources-C.png`.

## T1407 The "Fishing more than one water today" sheet words
Sheet shown on the Vedder's Whitefish (Region 2, 15 a day), `T1407-today.png`. Today's words say "Region 2's limit",
which reads badly for "Regions 4 and 7A's limit". The facts check in the ticket (which waters carry the two
cross-region kokanee rows, what the book says) is NOT done here; the data shows those rows come from a "Zone A"
rule (10 kokanee across Regions 4 and 7A), so whether the words are false for a given water is still open.
- **A (recommended): three short lines.** "In one day, you may keep up to 15 whitefish from all waters in Region 2
  together." / "At each water, also keep to that water's own daily limit." / "Possession limits are a different rule."
  Why: drops the two-way "limit counts toward limit" sentence; names the area as a place, no "'s". Changes from today:
  4 lines become 3; the "This water uses..." sentence goes. `T1407-A.png`.
- B: same four lines, grammar fixed ("follows the limit for Region 2"). Smallest change. `T1407-B.png`.
- C: headline first: "15 whitefish a day in total." "Every water in Region 2 counts toward it, all day." Shortest. `T1407-C.png`.
The share line ("No more than N of the M may come from streams") is untouched in all three.

## T1075 The Gear line on lakes
Cause found: the book rule is "No person shall use as bait ... any freshwater invertebrate ... at a lake". The row's note
"Not on lakes." is a scope tag; on a lake, under "Not allowed", it reads as a double no (`T1075-lake-today.png`, Dick Lake).
On a stream the same row says "Allowed" with "On streams." (unchanged here). Count of waters changed: not counted;
393 gear answers in release r-cb33c6f1a341 carry the `not_on_lakes` reason (not a count of waters).
- **A (recommended): on a lake, no note.** The "Not allowed" heading already says it. Fewest words. `T1075-lake-A.png`.
- B: "Banned on lakes." Keeps a note, plain. `T1075-lake-B.png`.
- C: the rule in plain words: "No water insects or crayfish as bait at a lake." Longest; says exactly what the book says. `T1075-lake-C.png`.

## T1100 Open-source notices in Sources
Today: no entry (`T1100-notices-today.png`, the page's foot). Rows below are SAMPLE rows (names and licences only, ten
of them); the real list is generated from the lockfile, with a build check. Shown after the joined list A above.
- **A (recommended): the list in the page, under "Open-source software and fonts", one row each: name, licence, "Licence text ↗".** Why: BSD and OFL
  ask for the notice to travel with the app; nothing to open first. The real list is long (all shipped packages), so the page gets
  much longer. `T1100-notices-A.png`.
- B: one framed row "Open-source software and fonts ›" opening its own page. Keeps Sources short; one more tap. `T1100-notices-B.png`.
- C: the same box as a fold ("v") that opens in place, one line per library. Compact, no licence text link per row. `T1100-notices-C.png`.

## Not verified
Light theme and web 900 px only (no dark, cvd, text scale, 320/360/390, 1280, no phone). No axe or tap-size check.
`aria-selected`, the Synopsis highlight box, Sources edition lines and Map tiles version, the real notices list, and the
T1407 facts check were not built or checked. Nothing passed `pnpm check` (no build made).

## Owner picks (2026-12-07)
T1379 A · T1380: glossary "today is better maybe just making the page text a tiny bit bigger inline. for references it is A" (Sources A) · T1407 A · T1075 A · T1100 A.
