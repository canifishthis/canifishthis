# T1923 — "Also called Jones Lake": a water's other names beside its name

Status: IN PROGRESS — built on the joined data branch of 1.1.0; it shows with the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1923 | "Also called Jones Lake": a water's other names beside its name | IN PROGRESS | — | the one data build of 1.1.0, then phone pictures |

Release: this release
Affects: both apps, data

Source: Dawson's notes on cards q-words-91 and q-words-93 of the All findings page, then his pick on q-words-102.

## Owner
- [x] 2026-12-24 — (q-words-91) "Make sure other valid names still count as name variants for search etc. should we have a way to view other names
  too if a user clicks on the name in a card or something ?)"
- [x] 2026-12-24 — (q-words-93) "Could even change the bathy map name variants (depth map name variants) to include link to PDF on .gov"
- [x] 2026-12-24 — (q-words-102) picked b, "A line under the name" ("Also called Jones Lake"; a tap opens the list). His note: "I like the also
  called but ideally in same line? Unless we can avoid making header any bigger".
- [x] 2026-12-24 — (asked if it waits for the release after 1.1.0) "No we want it in 1.1.0"
- [x] 2026-12-25 — (asked if the new words "In the B.C. lake survey" and "In the federal salmon rules" are good) "We want to find the survey"

## Work
1. The line, in the app's `WaterTitle` (every tab): "Also called Jones Lake" with the `v` chevron, in the accent.
   - On the same line as the name when both fit whole.
   - Else under the name, in the room the name's row already holds (48 px: a one-line name and this line fit).
   - Where neither fits without a taller page top (a name on two lines, or a part's place line on the Map tab), only the chevron beside the name; nothing where even the
     chevron would push the name onto a second line.
   - Nothing when the water has no truly different name.
   - On the Facts tab of a water with a map the name is a chip on the map (`MapNameChip`): the same words stand in it beside the name, clear of the
     Layers button, else only the chevron; the chip is no taller (bug hunt r101-open-4, 2026-12-25; tried at 320, 390, 500, 600 and 844 px).
2. A tap opens a sheet, "Other names of Wahleach Lake": one row per name, where it is from ("In the B.C. Synopsis and in the fish stocking
   records", "On the B.C. government’s depth chart"), and for a chart "Open the depth chart (PDF) ↗".
   A name from the lake survey also has "Open the lake survey (PDF) ↗" (new words, a proposal). Most words were on the card he picked from;
   "In the B.C. lake survey" and "In the federal salmon rules" are new, a proposal.
3. Data: a reviewed list, `data/curated/waters/other_names.json`: 272 names on 264 waters, 63 with B.C.'s depth chart, read one by one from the
   atlas's name records on 2026-12-24. The bundle (`pipeline/deliver/bundle/other_names.py`) writes it to the new table `other_name`, which the
   release ships in `core` and its region slices. A release without the table shows nothing.
4. Which names are on the list: only a truly different, whole name that a record gives this water. Left out:
   - the same name written another way ("WAHLEACH L."), codes and numbers ("LAKE #5009"), short forms ("GREEN L."), misspellings kept for search;
   - a place on the lake ("HIGHWAY 97 OSYOOS BRIDGE"), names of part of a water, a chart's title for several lakes;
   - likely misprints of the shown name ("Foot Lake" for Boot Lake); offensive names; names from OpenStreetMap; a name the records give to two
     lakes beside each other (Five Mile Lake), or that a lake close by has too ("Blind Lake" for Barsby Lake).
   A second review (2026-12-25) took 23 names off. A depth chart is named only where the chart itself prints the name.
   Search keeps finding every name, said or not, and now also each listed name the records write another way ("Six Mile Lake", which the records write "6 MILE").
5. The build prints a listed water the registry lacks and a listed name that became the shown one, and leaves it out. More than ten lacking waters
   stop it.
6. The survey itself (2026-12-25): 13 names come from the Province's lake survey table, which holds no link for them. Each lake was looked up by its number on
   the Province's report site (EcoCat); 11 have a report whose pages print the name (`survey` in the list, `other_name.survey`). Two keep the words
   without a link: Anah Lake's report (55567) prints an offensive name for it, and the sheet of Lost Girl Guide Lake (29163) prints only "Loch Ness".
   Of several surveys of a lake, a typed one that prints the name was taken. A second review read all 11 and found each to be the right lake.

## Acceptance
- The page top has the same height with and without the line: 390 and 320 px wide, a short name, a long name, a river with a part (Rules and Map).
  Measured on the built app 2026-12-24 (web, real release with the table added), 300, 320 and 390 px: 48 px with and without, 52 px on the Map tab.
- Text size 1.3 and 2: no word is cut, the line goes under the name or gives way to the chevron.
- A whole-string test for each new word; search still finds Wahleach Lake by "Jones Lake".
- Phone pictures on an iPhone and an Android phone.

Examples: Wahleach Lake (Jones Lake), Pickering Lake (North) (Weatherhead Lake), Zymoetz River (Copper River).

Size: M. Owner: no. Default: as above.
