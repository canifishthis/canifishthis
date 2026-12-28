# T1686 — Facts, names and places the next data build puts right

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1686 | Facts, names and places the next data build puts right | IN PROGRESS | — | the pull request; a full data build on the Mac before merge |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| r2-all-1, r2-all-x1 | A river's length held the lake it starts from (Sproat River 26.6 km, 2.6 km of it river) and what lies outside B.C. (the Beaver). Both left out; a lake part-way along stays |
| r2-all-5 | A source height lower than the mouth's (Eaglet, Fisherman and Swallow creeks, flat sloughs) gave a wrong drop. Both heights are left out there |
| facts-5 | Wapiti Falls was put on another part of its river: its measure is past its line's end. Such a place is read by its point; off the line it is left out and counted |
| gauges-3 | "How high for the date" rounded levels to 10 cm at four gauges. Every level keeps millimetres |
| r4-tidal-5 | The gauge at the Campbell River's mouth had no word about the tide. On the list, and the build prints every gauge on tidal water that has no flag |
| r2-all-6 | Eight waters had ";" or double spaces in their names ("Moose;Lake #230"), and 130 stocking names under them. Cleaned from every source |
| atlas-1 | A creek 250.0 m long drawn as 249.998 m could be "outside B.C.". It must draw less than half of what it claims |
| atlas-5 | A creek whose side channel is removed could join the wrong channel: the distance is read from the junction itself, and a river's side channels are the river to a creek that joins it |
| r4-pipe-4 | "Flows into" on 34 lakes opened the river above the lake (Adams Lake, the tag 53 km from the outlet). The way out is the stretch lowest on the river that touches the lake, and the tag stands where it does |
| r4-pipe-1 | Meadow Creek and Meadow Creek Diversion each flowed into the other. The shorter is the side channel; the build stops if two waters flow into each other |
| data-release-4 | Williston Lake Zone B could miss the lake's three other zones on the web: a region's file holds a zone's siblings |
| trout-3 | Donnely Lake read 641 m deep; its chart prints 33 m. The sheet's eleven levels are read as printed (checked against the Province's file), and a depth over 520 m stops the build |
| r8-facts-2 | The Theodosia, the Kloiya and Lava Fork run to the sea or the border and "flowed into" a lake or creek of another river. Left out by the watershed codes; the build prints each |
| r8-facts-3 | 346 lakes under half a hectare had no Size and 0.6 and 1.4 ha read the same. One decimal below 10 ha, "under 0.1 ha" for the smallest; the app shows both |
| r9-unread-pipe-1 | 572 cascades the Province spells "Cascade/Chute" were not on the map. Kept; each build prints the names it leaves out, with counts |
| r9-unread-pipe-2 | 24 lakes could be "seen down to" deeper than they are deep (Honeymoon Lake). That clarity is left out and counted |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)

## Not here
- facts-2 (Byrne Creek named Power House Creek): `data/curated/waters/added_streams.json` is written by a tool that needs the city stream
  files on the Mac. T1529 redoes the city streams: one extension per FWA line, only where it touches the line's top; the others tributaries;
  overlapping measures refused. Lines 356268746, 360767895, 360827018.
- release-files-2 (each region twice in the map tiles): it may make the region tint lighter, so it waits for pictures (T1688).
- atlas-5's list of creeks that join elsewhere: not printed, because the nearest channel is now the one chosen for a creek. A river's own
  side channels keep the way they had (2026-12-28: the Morice at Lamprey Creek stopped the build).

## What the Mac build must show
- "exits: N left out": the Theodosia, the Kloiya and Lava Fork, and read any other name on it. If Lava Fork is not there, the lake's code differs.
- About 4,376 cascades (were 3,911); Honeymoon Lake with no "See down to"; Sherwood Pond with a Size; a town's "nearby" list still in order.
- Give T1648 the lakes under "secchi > the lake's max": in some the depth is the wrong figure.
- No stop at "flow into each other". Read "flows into" of Adams, Chehalis, Kitsumkalum and Seymour lakes, the Waneta Reservoir (never the
  stub at the border), Portage Lake (Dease River) and Dina Lakes.
- Adams Lake's "Flows into" opens the river below the lake; Meadow Creek flows into the Duncan River.
- Sproat River 2.6 km, Beaver River 52.5 km, Donnely Lake 33 m; "TIDE:" lines, each read and either listed or left.
- The binding diff by place (atlas-1, atlas-5, r2-all-6 touch the atlas).
