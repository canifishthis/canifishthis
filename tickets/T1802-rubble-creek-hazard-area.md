# T1802 — The Rubble Creek Landslide Hazard Area is on the map and on its waters' pages

Status: IN PROGRESS — built 2026-12-23, waits for his pick of the look, the data build and the phone look.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1802 | The Rubble Creek Landslide Hazard Area is on the map and on its waters' pages | IN PROGRESS | feat(T1802) | his pick of the look, the data build and the Mac test |

Release: this release
Affects: data, both apps

## Owner
- [x] 2026-12-23 — "can you add the warning the book says to streams in here?" and "we also want to find ruble creek rock fal hazard area
  polygon for the section on it in book".
- [x] 2026-12-23 — findings page q-closures-rubble: "both", "i just want the poolygon on th emap with a label then the note in each waters page".
- [ ] 2026-12-23 — which look: A (amber tint, dashed edge, amber warning on the page), B or C; and the words of the note.

## Built
- The book, printed p.21: "NOTICE TO ANGLERS The area known as the Rubble Creek Landslide Hazard Area is a high risk slide area. People who fish
  in this area do so at THEIR OWN RISK." The app showed it on no screen, and held it on Rubble Creek alone.
- The shape is the Province's own (Crown land file 2405831, 2,792 ha, Open Government Licence - British Columbia), in
  `added_areas.geojson` with its evidence. RULINGS E67.
- `area_closures.json` `hazard_areas`: membership only. No river is cut at its edge and no answer changes. `notice` names the book's rule.
- The tiles draw it as their own layer `hazard_area`, with its name. It is never the red of a closure.
- `bundle/outside_note.py` writes the note on every section of every water in the area (`section_note`, T796), in the book's words. A named
  water says it on its whole page, and says "Only part of this water is in the area." where that is so (82 km of the Cheakamus, 12 km inside).
- The website's water pages print the note too; they left every such note out before.
- The app draws a note that opens with "⚠ " in the warning amber. An older app shows the same words as a plain note.

## Not covered
The other warnings the book prints are still on no page: thin ice on 20 lakes, and the mercury note on Pinchi Lake
(`docs/research/answers-recheck/new-problems.md`, point 5). The same note can carry them; he has not been asked.

## Done when
- `test_t1802_hazard_area.py`, `keep.test.ts` and `SectionNote.test.tsx` pass.
- After the data build the web, iPhone and Android maps show the shape and its name, and the Cheakamus River and Daisy Lake pages the warning.
