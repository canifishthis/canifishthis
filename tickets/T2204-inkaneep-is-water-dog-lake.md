# T2204 — The name Inkaneep moves from a pond on Inkaneep Creek to Water Dog Lake

Status: IN PROGRESS — built, in its pull request; it shows after the Mac's data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2204 | The name Inkaneep moves from a pond on Inkaneep Creek to Water Dog Lake | IN PROGRESS | — | the Mac's data build; merge |

Release: this release
Affects: data

Source: the check of every stocked lake match and name (T2142). Owner 2027-01-02: "yes fix the name if we are SURE".

## What was wrong
The Province's old stocking list has a lake called Inkaneep (code 01691OKAN, stocked 1957 to 1961). `stocking/matches.json` has it on Water
Dog Lake (wbk 329459288, near Oliver, Region 8). `name_variants.json` had the name on a pond of Inkaneep Creek (wbk 329461300).
A nameless pond that a stream runs through counts as part of the stream (`flowing.fold_widening_ponds`, T679). The wrong name kept
this one a lake of its own, so the app showed it open while the creek is closed.

## Why Water Dog Lake is the right one
| | the 1957 survey and depth map of Inkaneep Lake (EcoCat 35734) | Water Dog Lake | the pond |
|---|---|---|---|
| place | 49° 8', 119° 31' | 49° 7.9', 119° 30.5' | 49° 5.3', 119° 19.5' |
| height | 1,300 ft (the sheet), 1,200 ft (the map) | 1,358 ft (414 m) | 4,272 ft (1,302 m) |
| outline | round, with a thin arm to the southwest | the same | a narrow strip, 140 m by 40 m |
| depth | 38 ft | not in the sources | not in the sources |

- Places and outlines: the Province's lake layer and its names office, where "Water Dog Lake" is the official name (since 1983). Heights:
  Canada's elevation model.
- The Province's planting card (EcoCat 42055) has the same numbers as its stocking list for 1957 to 1960. For 1961 the card says 6,000
  and the list 8,000.
- The Province's own summary of Water Dog Lake (EcoCat 51423, 1998): 49° 08', 119° 30', 400 m, drains to Inkaneep Creek, stocked in
  earlier years. The planting card says "East and south of Oliver" and "on Indian Reservation"; the names office has Water Dog Lake on
  Osoyoos I.R. 1.
- **What does not fit**: the survey says 50 acres (20 ha), Water Dog Lake is 5.8 ha. The map's scale makes the drawing about 52 acres, so
  one wrong scale would explain both; that is a guess. The shoreline is too long in the same way (7,120 ft on the map, 5,967 on the sheet,
  about 3,380 for the lake). The map's sheet number is 82-E-6W, where the survey sheet has the right one (82 E/4 E), and the card says 1,100 ft. Of the 76 lakes over 1.5 ha within 30 km, none is round with that arm at that place. The
  pond is 0.3 ha, so it fits far worse.
- The lake code puts the name on the pond. The code comes from the Province's list, not from a survey.

## What changes for anglers
- **The pond** becomes part of Inkaneep Creek: closed April 1 to June 30 (the book, page 68, "any stream in Region 8"). The rest of the
  year it takes the creek's limits: 4 trout and char a day instead of 5, no more than 2 over 30 cm, bull trout released, and
  brook trout counted apart (20 a day). No kokanee may be kept (a lake allows 5), and the hook must be single and barbless all year.
- **Water Dog Lake** keeps its name and its rules. A search for "Inkaneep" also finds it.

## For the Mac
1. The full data build with the atlas (`name_variants.json` is an atlas input): `pipeline build --atlas --promote`, then the release.
2. Search "inkaneep": the two creeks of that name (`gnis:10228`, `blk:356370187`) and Water Dog Lake, and no lake named Inkaneep.
3. The binding diff: wbk 329461300 joins `gnis:10228` (11 pieces become 12), and no other water changes. Only the build proves the
   fold; a saved spot on the pond keeps an id that no longer exists.
