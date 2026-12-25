# T1802 — The Rubble Creek Landslide Hazard Area is on the map and on its waters' pages

Status: IN PROGRESS — built 2026-12-23, waits for the data build and the phone look.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1802 | The Rubble Creek Landslide Hazard Area is on the map and on its waters' pages | IN PROGRESS | feat(T1802) | the data build and the Mac test |

Release: this release
Affects: data, both apps

## Owner
- [x] 2026-12-23 — "can you add the warning the book says to streams in here?" and "we also want to find ruble creek rock fal hazard area
  polygon for the section on it in book".
- [x] 2026-12-23 — findings page q-closures-rubble: "both", "i just want the poolygon on th emap with a label then the note in each waters page".
- [x] 2026-12-23 — which look: he picked "b" on the findings page (q-words-55): amber stripes and a solid edge, with the amber note and the
  words as sent.
- [x] 2026-12-23 — thin ice at 20 lakes and the mercury warning at Pinchi Lake: "yes" to "Yes, show both" (q-words-56).
- [x] 2026-12-23 — the mercury advice at Jack of Clubs and Williston lakes too: "yes" (q-words-58). The website's heading "Note": "yes" (q-words-60).
- [x] 2026-12-23 — "the rubble creek looks good", 12:32 AM Vancouver, to the post that showed look B and quoted the note's new sentence
  "Only part of this water is in the area."

## Built
- The book, printed p.21: "NOTICE TO ANGLERS The area known as the Rubble Creek Landslide Hazard Area is a high risk slide area. People who fish
  in this area do so at THEIR OWN RISK." The app showed it on no screen, and held it on Rubble Creek alone.
- The shape is the Province's own (Crown land file 2405831, 2,792 ha, Open Government Licence - British Columbia), in
  `added_areas.geojson` with its evidence. RULINGS E67.
- `area_closures.json` `hazard_areas`: membership only. No river is cut at its edge and no answer changes. `notice` names the book's rule.
- The tiles draw it as their own layer `hazard_area`, with its name. It is never the red of a closure.
- `bundle/outside_note.py` writes the note on every section of every water in the area (`section_note`, T796), in the book's words. A named
  water says it on its whole page, and says "Only part of this water is in the area." where that is so (82 km of the Cheakamus, 12 km inside).
- A warning in a water's own row is a note too, in the book's words and with its page: "⚠ WARNING! Dangerous thin ice due to aeration! (B.C.
  Synopsis p.29)" on 20 lakes, and Pinchi Lake's "NOTE: see mercury warning on page 75". A row warning that reaches no water stops the build.
- The mercury advice of Jack of Clubs Lake (p.45) and Williston Lake (p.61 and p.66) is said the same way.
- The website's water pages print the note too; they left every such note out before.
- The app draws a note that opens with "⚠ " in the warning amber. An older app shows the same words as a plain note.

## Not covered
The book's other advice rows (`advisory`) and the warnings in its zone tables (boats on the Peace River, the fenced area round an aerator,
crayfish traps). He has not been asked about them.

## Done when
- `test_t1802_hazard_area.py`, `keep.test.ts` and `SectionNote.test.tsx` pass.
- After the data build the web, iPhone and Android maps show the shape and its name, and the Cheakamus River and Daisy Lake pages the warning.
