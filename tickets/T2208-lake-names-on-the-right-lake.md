# T2208 — Lake names stand on the right lake, and real names replace labels

Status: IN PROGRESS — built, in its pull request; it shows after the Mac's data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2208 | Lake names stand on the right lake, and real names replace labels | IN PROGRESS | — | the Mac's data build and check; merge |

Release: this release
Affects: data

Source: the check of every stocked lake match and name (T2142). Owner 2027-01-02, findings page, cards `lake-ponds`, `lake-also`,
`lake-search`, `lake-better`, `lake-two-names`, `lake-heal`, `lake-old`, `lake-proof`: yes; `lake-westwick`: "A: the big lake"; `lake-unknown`:
"Leave them". Then, asked whether these go into 1.1.0: "Yes, in 1.1.0". Each finding had two readers; their lines, with the sources, are in
the project's files (`after-1-1-0/stocked-lake-check/out/`).

The cause: the Province keeps other names for each stocked lake, and they were copied to every lake with the same official name, or
placed by the lake number alone.

The commits up to 41e7dd0d9 say T2205: another ticket took that number on main first.

## Names shown after the build
| lake (wbk) | today | after |
|---|---|---|
| 329459368 | no name | Gellatly Lake |
| 329461579 | Gellately Lake | no name |
| 329042018 | no name | Blue Jay Lake |
| 329042086 | Blue Jay | Grey Jay Lake |
| 329123712 | no name | Riverside Lake |
| 329123714 | Riverside Lake | no name |
| 329303489 | Fowl 1 | Fowl Creek Lake No. 1 |
| 329303472 | no name | Fowl Creek Lake No. 2 |
| 329303985 | Fowl Creek Lake No. 1 | no name |
| 329533009 | Anniversary | no name (Powell Lake, 329532466, is "also called Madeley Lake") |
| 329500453, …505, …435, …416 | Unnamed Lake A, B, C, D | George's Lake, Notch Lake, Goose Lake, Loon Lake |
| 329500498, …447, …561, …475 | Unnamed Lake E, F, G, I | Merland Lake, Snake Lake, Lil Lake, Elmer Lake |
| 329353216 | Hart Lake (Fort St. James) | Hart Lake |
| 328973433 | Unnamed Kispiox #1 | Bartok Lake |
| 329216738 | 1-Nonie Lake 2-North Cariboo L. 3-South Cariboo Lake | Nonie Lake |
| 329534275 | Bleeker L. No.3 L. Roche Lake Group | Tom Campbell Lake |
| 329069342 | Surveyors Lakes | Fisher Lake |
| 329246334 | Shelly Lake | Wooden Shoe Lake |
| 329321011 | West Badger Lake | Spooney Lakes (the official name; owner 2027-01-02, shown pictures: "1. Spooney Lakes first") |
| 329676412 | Heal Lake | gone from the app |

Worked out from the name file with the build's own name rules, before and after; no other lake's shown name changes.

## The rest
- **"Also called"**: the other lake's name goes from 15 pages. New: the book's label beside the eight lakes of maps A and B and beside Hart Lake,
  "Unnamed Kispiox #1" beside Bartok Lake, Madeley Lake (Powell Lake), West Badger Lake (Spooney Lakes), Little Brown Lake (Little Bishop Lake), Shelly Lake (Wooden Shoe Lake).
- **Search**: about 125 names come off lakes they do not belong to, or were no names; 12 are put right. "Cedar Creek" comes off Partington Creek and
  "Cedar River" off the Sumallo River. The cut for De Boville Slough stays.
- **Stocking list**: Coquihalla, Dairy, Brennan and Boot move to their own lakes; Five O'Clock, Norman, Kernaghan #2 and Clark #1 are proven, so the
  first two lose the note "most likely"; Westwick stays. All but those two are from before 2020 and show nowhere.
- **Heal Lake** was drained in 1991: no name, no stocking, no depth chart, and since the owner's second
  word (2027-01-02, "Fix those 2 as well?") no shape: `not_water.json` names the creek that is drawn through it (`creek`), and the atlas build gives the
  176 m inside the lake back to that creek. The air picture shows the landfill.

## Rules
**One lake changes: Fowl Creek Lake No. 2 (329303472, 24 ha), which Fowl Creek (`gnis:11887`) runs through.** Nameless, it counts as the
creek; named, it is a lake of its own (T679, T2204 the other way round). The creek's rules then end there. Region 2's for streams: trout and
char go from 2 a day, hatchery only, to 4 a day; kokanee from none to 5; no single barbless hook. The bait ban is the Birkenhead River row's
"Incl. Tribs" (page 22), which means streams only. Its depth chart (00270001) moves from the
creek's page to its own, in `placings.json`. Owner 2027-01-02, shown the map and both rules, on a card: "Yes, lake rules".

No other lake that gains or loses a name lies on a named stream: read along the whole of each stream line, not only inside the lake, where
the Province leaves the name out. A lake with no name has no page of its own, so the pages of 329461579, 329123714, 329303985, 329533009
and 329676412 go, with a spot saved on them or an address that leads to them (as in T2204).

## Left
- The old chart titles of Nonie, Tom Campbell and Fisher Lake are only search names: `other_names.json` leaves chart titles out.
- Chuck Lake (on Little Dum Lake, 329321212; should be 329321043) and Horeb Lake #2 (on Climax Lake; should be 328966146): the right lake has no page.
- Six names come off a wrong lake while their right lake has no page, so search finds nothing for them there: North Fork (329106564), Quarrie (329123671),
  Big Bastion (329054747), Driftwood (329094022), Howlong (329106706), Paradise (329524401).
- `cuts.json` still says that the real Cedar Creek is not identified: it joins Hyde Creek at 49.28297, -122.73823, 459 m above the cut.

## For the Mac
1. The full data build with the atlas: `pipeline build --atlas --promote`, then the release. The depth chart files again (chart 00073401 goes).
2. The shown names of the table, and the "Also called" lines of Chimney Lake (gone) and George's Lake ("Unnamed Lake A - Map A").
3. The binding diff: only Inkaneep's pond (T2204) and Fowl Creek Lake No. 2 change rules.
4. Heal Lake's shape is gone, and the nameless creek 354139324 is one line from end to end. The build's log says "1 line(s) through 1 lake(s)
   that are gone given to their creek: 329676412".
5. `python -m pipeline.stocking.matches` names the `absent` marks that can come off: 00856OKAN, 00560BELA, 00019ELKR.
