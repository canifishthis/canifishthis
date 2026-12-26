# T1801 — The closed part of a lake is red on the Game fish map

Status: IN PROGRESS — built 2026-12-23, waits for the data build and the phone look.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1801 | The closed part of a lake is red on the Game fish map | IN PROGRESS | feat(T1801) | waits for the data build and the Mac test |

Release: this release
Affects: data, both apps

## Owner
- [x] 2026-12-22 — on Seton Lake: "can we add note + closure color in map? like babine lake in salmon?" On Morice Lake: "can we do
  something like babine where we add note and in the map add color?"
- [x] 2026-12-22 — findings page q-words-40, 10:05 PM Vancouver, three pictures from the app: "a", which is "A, solid red, only on
  closed days".
- [x] 2026-12-23 — findings page q-words-59: "a", which is "The red part of the map is closed at those times. This page shows the rest of the
  lake.", for "The map cannot show that part yet." Built 2026-12-24, for a day the part is closed;
  on an open day there is no red, so the page says only "This page shows the rest of the lake."

## Built
- `data/curated/regulations/closed_lake_parts.geojson`: three shapes, Prudhomme Lake south of the bridge (1.5 ha, owner 2026-12-23: "also we want to colour that section like babine lake"), Seton Lake's arm above the dam (4.7 ha) and the outlet of Morice Lake
  (2.1 ha). Each `note` holds the evidence, why that line and the alternatives. **Morice's straight edge is a guess**: the book gives one
  point, the edge goes through it. Seton's edge is a reading: nobody has seen the signs.
- A shape is a place, not a rule. `pipeline/deliver/closed_parts.py` reads the days from the closure it belongs to (`seton_river.r4`,
  `morice_river.r8`, `prudhomme_lake.r1`, T1800) and stops the build when that rule is gone, is no closure, or is not on that lake.
- The shapes ride the salmon file's head (`lp`), as the book's one-half closures do (T1029): the Map tab already reads it for the Game
  fish map, on the web and on phones. An older app ignores the key.
- The map draws them with the layers of Babine's circles (T812), on the Game fish map only, in its closed colour, on closed days. A
  legend tap on another class hides them. A tap opens the lake's card. No new words.

- The lake's own Map (T1746's way) colours them too: `WaterModeHost` hands the same shapes over.
- The page's words (q-words-59) stand only where the map colours every closed part of that lake: the build marks those three rules
  (`not_yet_mapped.drawn`, from the same file as the shapes). Shuswap, Quesnel and the others keep "The map cannot show that part yet."

## Not covered
Weaver Lake and Kootenay Lake have the same kind of note (T1661) and no colour: he asked for Seton, Morice and Prudhomme only.
The Salmon map does not colour the three parts, although all are closed to all fishing: the question and the pictures were about the Game
fish map.

## Done when
- `test_t1801_closed_lake_parts.py`, `salmonBank.test.ts` and `salmon-circles.test.ts` pass.
- The Mac's data build prints "3 closed lake parts drawn", and the web, iPhone and Android maps show all three (T1600 Mac checks).
