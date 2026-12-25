# T1923 — "Also called Jones Lake": a water's other names beside its name

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1923 | "Also called Jones Lake": a water's other names beside its name | OPEN | — | the names cleaned, the link column in the data, then the line and its list in the app |

Release: next release
Affects: both apps, data

Source: Dawson's notes on cards q-words-91 and q-words-93 of the All findings page, then his pick on q-words-102.

## Owner
- [x] 2026-12-24 — (q-words-91) "Make sure other valid names still count as name variants for search etc. should we have a way to view other names
  too if a user clicks on the name in a card or something ?)"
- [x] 2026-12-24 — (q-words-93) "Could even change the bathy map name variants (depth map name variants) to include link to PDF on .gov"
- [x] 2026-12-24 — (q-words-102) picked b, "A line under the name" ("Also called Jones Lake"; a tap opens the list). His note: "I like the also
  called but ideally in same line? Unless we can avoid making header any bigger".

## Work
1. The line, in the app's `WaterTitle` (every tab): "Also called Jones Lake" with the `v` chevron, in the accent.
   - On the same line as the name when both fit whole.
   - Else under the name, in the room the name's row already holds (48 px: a one-line name and this line fit).
   - Where neither fits without a taller page top (a name on two lines, or a part's place line on the Map tab), only the chevron beside the name.
   - Nothing when the water has no truly different name.
2. A tap opens a sheet, "Other names of Wahleach Lake": one row per name, where it is from ("In the fishing rules book and the fish stocking
   records", "On the B.C. government’s depth chart"), and for a chart "Open the depth chart (PDF) ↗". The words were on the card he picked from.
3. Data: `name_source` in the core database gets a column for the link (`name_variants.json` entries carry it as `source_ref`).
4. Which names are said, decided in the build, not in the app:
   - Not the same name written another way ("WAHLEACH L."), nor a name already inside the shown one ("Fountain Lake" for "Kwotlenemo (Fountain) Lake").
   - Not a lake number ("LAKE #5009").
   - Not a place on the lake: some stocking records name a beach or a bridge ("HIGHWAY 97 OSYOOS BRIDGE", Osoyoos Lake). These need a look by hand.
   - Capital letters made into a name ("JONES LAKE" → "Jones Lake"); one row where several sources say the same name.
   - Search keeps finding every name, said or not.

## Acceptance
- The page top has the same height with and without the line: 390 and 320 px wide, a short name, a long name, a river with a part (Rules and Map).
  Measured in the test build on 2026-12-24: 48 px both ways, 52 px on the Map tab of the Zymoetz both ways.
- Text size 1.3 and 2: no word is cut, the line goes under the name or gives way to the chevron.
- A whole-string test for each new word; search still finds Wahleach Lake by "Jones Lake".
- Phone pictures on an iPhone and an Android phone.

Examples: Wahleach Lake (Jones Lake), Pickering Lake (North) (Weatherhead Lake), Zymoetz River (Copper River). About 900 waters have a truly
different name (926 by a script count over the release of December 2026, before the hand look).

Size: M. Owner: no. Default: as above.
