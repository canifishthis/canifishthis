# T1723 — City closures the owner says yes to, for 1.1.0

Status: OPEN — the owner said yes to cards 11 to 19; those 13 closures are in the data source, and 21 Mile Creek
(card 20) down to its drinking water line. Maxwell Lake is in as "No public access". Chilliwack's four nature areas are in too. Docks and swimming beaches
of seven waters are lines under "Where you can't fish". Sardis Pond (q-city-5) gets no city note.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1723 | City closures the owner says yes to, for 1.1.0 | OPEN | — | his answer on where 21 Mile Creek ends, then the Mac's atlas build and binding diff before merge |

Release: next release
Affects: data

## Why
Owner, 2026-12-22, on the wildlife areas (T1722): "we want them in this release. same with municipal ones once we go through them". The
first inventory of these waters is T981. This ticket builds only the ones he accepts.

## One shared way
A city closure is one more row in `data/curated/regulations/local_closures/`, the source T981 made and T1720 (PR 1181) widened: a whole
water, one "No Fishing" rule of a superior authority, and its `authority` (who, document, section, link, words). Agreed with the
T1720 and T1722 work on 2026-12-22: no second path. This branch stands on PR 1181 and merges after it.

## The rows, one per card on the findings page
The proposals in the data's own shape: [T1723-files/city-closures.json](T1723-files/city-closures.json), read by nothing. The accepted ones
are copied into `data/curated`.

| card | water | item | source | also needs |
|---|---|---|---|---|
| q-city-11 | Godwin Lake, Surrey | wbk 329292854 | Bylaw 18896 s.3(b) | its name (unnamed in the Freshwater Atlas) |
| q-city-12 | Surrey Lake, Surrey | wbk -26 | city page; By-law 13480 s.34(a) | an outline (OpenStreetMap) |
| q-city-13 | Salish Pond, Chilliwack | wbk -27 | Bylaw 3290 s.24(1)(a) | an outline (OpenStreetMap) |
| q-city-14 | Diefenbaker Park Pond, Delta | wbk 329292313 | Bylaw 8544 s.4.4(10) | its name |
| q-city-15 | Sunstone Park Pond, Delta | wbk 329292142 | Bylaw 8544 s.4.4(10) | its name; the Atlas shape (2.06 ha) is from before the park, only 25% inside it, and the pond is 0.26 ha: his card shows both |
| q-city-16 | Rainbow Lake, Whistler | wbk 329303505 | town page | — |
| q-city-17 | Allen, Hamilton, Stevens, Henderson Lakes, No. 2 Reservoir | five wbks | village page | the names of the last three |
| q-city-18 | Swan Lake, Saanich | wbk 329676327 | sanctuary page | the place word `nature_sanctuary` |
| q-city-20 | 21 Mile Creek, Whistler | gnis 30184, above one new cut | town page | — |
| q-city-21 | Chilliwack's four nature areas | four outlines, cut clean | Bylaw 3290 s.26(2) | the outlines (below) |
| q-city-19 | Stocking Lake, Ladysmith | wbk 329101323 | town brochure | a named exception: the book rules it too |

How each unnamed water was matched: Godwin and Diefenbaker by the OpenStreetMap shape on the same spot; Stevens, Henderson and No. 2
by the provincial dam register (WRIS_DAMS_PUBLIC_SVW), whose dam of that name stands at the lake. T981's Browne Creek (`gnis:9713`, near
Lund) and Peach Creek (`blk:360830493`, near Malibu) are other creeks: never use them for Chilliwack.

## In this change already
- `authority.place` takes `nature_sanctuary`, with the small label "Nature sanctuary" (owner 2026-12-22, his yes to card q-city-18).
- A drinking-water closure of one lake reads "closes Allen Lake"; only an area takes "the" ("closes the Capilano Water Supply Area").

- Maxwell Lake (wbk 328996527), access and no fishing rule: a `no_access_water` ring in `added_areas.geojson` and the def
  `no_access_waters`, drawn in the same tile layer and grey as other land the public may not enter. The page's tag is "No public access" and its
  sentence "All of this water is in Maxwell Lake protected watershed. The public may not go there. A fishing licence does not change this."
- Chilliwack: Browne Creek Wetlands, Peach Creek Spawning Channels, Great Blue Heron Nature Reserve and Lexw Qwò:m Park, outlines from the
  Province's Local and Regional Greenspaces (the City's data and licence), in `added_areas.geojson`, def `city_nature_areas`. The Vedder River,
  its side channel and the Canal are taken out. Lickman Ponds and Channels, also in the bylaw, has no official outline: left open.

## When he answers
1. Write his answer below, word for word.
2. Move only the accepted rows: `entries` to `region-<n>.json`, `lakes` to `added_lakes.geojson` (and its licence line), `names` to
   `name_variants.json`, all through `curated_write`. Name them in the file's `_about` and in the accepted-rows test. A no stays out.
   An added outline (26, 27) also goes in the lake list of `pipeline/common/sources.py` and `data/LICENSE-ODbL.md`.
3. Stocking Lake only: `check_against_book` refuses a closure beside a book row, and stays so. A yes names this one pair in the code
   with his words, and a test shows that every other pair is still refused.
4. A second agent reviews the rows against their sources (W69).
Tried in a throwaway copy on 2026-12-22 with cards 11 to 18 accepted: the shape check, the corpus read and the guard against the book pass.

## Docks and swimming beaches (cards q-city-22, 23, 24, 26): the water stays open
Rows of a fourth shape in the same files, `authority.place` = `shore_place`: standing rules, so they close nothing, move no answer, and do not
give a lake "its own rules" on the map or in search. Each is one line in "Where you can't fish", with the town's name as its link, on every open day.

| entry | the line | source |
|---|---|---|
| Kootenay Lake, Lower West Arm | from Lakeside Park Wharf; from Hall Street Pier | Nelson Bylaws 3616 and 3610, s.3(d) |
| Koocanusa Reservoir | at the Koocanusa boat launch on Kikomun-Newgate Road | RDEK boat launch page |
| Stuart Lake | from the docks at Cottonwood Marina | Fort St. James Policy 3.7, item 32 |
| Osoyoos Lake | at swimming beaches, May 1 to October 1 | Osoyoos Bylaw 1278, s.15(e) |
| Shuswap Lake, Mara Lake | the same | Sicamous Bylaw 393, s.15(j); its beaches at Tecumseh and Cartier Roads (Schedule B) are on Mara Lake |
| Windermere Lake | the same | Invermere Bylaw 1559, s.64(e) |

A second agent opened every source and read the code (2026-12-22). From it: Mara Lake added, the map colour kept, the town's name on the website's page.

## Not in this ticket
- Sardis Pond (q-city-5): no city note (his words below). It already carries the same rule as the 12 other waters that are Youth/Disabled
  Accompanied all year, so nothing changes.

## Done when
- On the Mac: an ATLAS build (new names and outlines join only there), then the bundle beside live. The binding diff moves only the
  accepted waters, each to closed all year. Surrey Lake in Region 3 (wbk 329316073) and Mahood Creek do not move.
- Lake Maxwell is grey on the Rules map and on its own map, says "No public access", and keeps its electric motor rule; no other water's access moves.
- Each accepted water is found by name in search and shows who closed it, the words and the link.

- The docks and beaches lines show on the waters in the table above, each still open, and no other water's state, colour or answer moves for them.

## Owner
- [x] 2026-12-22 — "we want them in this release. same with municipal ones once we go through them"
- [x] 2026-12-22 — Which of these waters should the app show as closed? On the findings page he picked "Yes, close it" on q-city-11, 12, 13,
  14, 15 (after the card showed both shapes of Sunstone Park), 16 and 18, and
  "Yes, close all five" on 17, with no note on any.
- [x] 2026-12-22 — q-city-19: close Stocking Lake, and keep the book's boat rule beside it? "Yes, close it", no note.
- [x] 2026-12-22 — q-city-20, 21 Mile Creek: he picked yes and wrote: "just close it below rainbow lake? no town outline should be needed"
- [x] 2026-12-22 — the 2.5 km of 21 Mile Creek above Rainbow Lake, in the same watershed: "yes close this too"
- [ ] 2026-12-22 — Where should it end? Built: at the edge of the Province's drinking water area, 2.7 km above the mouth (card with a map).
- [x] 2026-12-22 — q-city-9, Maxwell Lake: yes, "No public access". He wrote: "lake maxwell no public access should mean it is coloured grey too."
- [x] 2026-12-22 — q-city-21, Chilliwack's nature areas: "Yes, once we have the outlines", no note. Shown the map of all four, 10:25 PM Vancouver: "Yes, close the red waters".
- [x] 2026-12-22 — q-city-22, 23, 24, a note for Nelson, Fort St. James and Koocanusa: yes, no note. He sees its look first.
- [x] 2026-12-22 — q-city-25, Kelowna's swimming areas: "no", so the app says nothing.
- [x] 2026-12-22 — q-city-26, Osoyoos, Sicamous, Invermere: "a", which is "No fishing at swimming beaches, May 1 to October 1".
- [x] 2026-12-22 — Where do notes about docks and swimming beaches go on the page? Shown four built looks: "A: In 'Where you can't fish'".
- [x] 2026-12-22 — q-city-5, Sardis Pond: "a", which is "A: Keep the province's rule and add a note about the city's ages", no note.
- [x] 2026-12-23 — How does Sardis Pond show the city's rules? Shown three built looks. He wrote: "it should close the same way yout accompanied does
  we dont even need city one here i dont think"
- [x] 2026-12-28 — "Are two short creeks near Chilliwack okay as 'No Fishing' all the way?" (no name, each partly inside a nature area and too
  short to split at its line: Great Blue Heron, 181 m, 102 m outside; Peach Creek Spawning Channels, 147 m, 111 m outside): "Yes". Claude had
  picked it for him in the night, as at Creston (T1656). Two `whole` rows in `area_edge_calls.json` by their two ends; no limit changed. Their
  notes there still say "not his answer": the file is an input of the atlas, so a changed word asks for a new atlas. Correct them with the next one.
