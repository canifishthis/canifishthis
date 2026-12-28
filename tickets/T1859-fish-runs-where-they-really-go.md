# T1859 — Fish runs: only on the rivers they use, and the real distance to the sea

Status: IN PROGRESS — built, its pull request is next, then one new run feed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1859 | Fish runs: only on the rivers they use, and the real distance to the sea | IN PROGRESS | — | the pull request, one new run feed (the owner starts it) |

Release: this release
Affects: data

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r22-fish-1, r22-fish-3), and his note there.

## What was wrong
- **Distance to the sea** (r22-fish-1). The Nechako said "about 10 km from the sea". The walk down the rivers took the shortest way out, and a side
  channel with no way on read as the sea.
- **Runs of other rivers** (r22-fish-3). The Quesnel listed the North Thompson's coho. The Foundation's areas have rough edges. Where an edge crosses
  a divide, a few small creeks of the next river counted as that run's, and the run then went down that river.
- **Ponds** (found while checking the code). A creek under stream order 3 is not a spawning place, but any pond that drains was one, also on such a
  creek. On the staging feed of December 24, 188,458 of the 262,372 spawning sections are lakes and ponds, and 170,576 pieces of small creeks say
  "Passes through here" only because of a pond above.

## What changes (`pipeline/runtiming/feed/bind.py`)
- `km_to_sea` reads the Province's own measures: each river's length from its mouth, and the place where it joins the next one (its FWA code).
  Rivers that come in from the U.S. or Alaska keep the part outside B.C. No number where a river on the way is not in our data (the Yukon side).
- `spawns`: a lake counts when the stream that drains it is of order 3 or more. A sockeye area with only a smaller lake keeps that lake.
- `drop_river_spill`: a river the run only touches over a divide is dropped (fewer than 100 sections, under 1 % of the run or fewer than 5, and under
  a tenth of that river's own spawning water). A creek that runs back into the area stays.
- `runs_dfo_saw` (2026-12-28): the first new feed took too much. The Foundation draws a lake's sockeye as the lake and its shore, so the rivers
  they spawn in (Scotch Creek, the Eagle, the Washwash) had no run, and a creek under order 3 had none even where DFO counted the fish. The pieces of
  a stream with a DFO survey of the fish and no Foundation run of it now take the run of the area the stream lies in (over half its length, never on
  a river `drop_river_spill` took the run off) or, for sockeye, of the first lake area it comes to; where DFO and the Foundation both name the run
  (early summer, late), only the same one. A neighbour's run stays away.
- `edge_only` (2026-12-28): a run with one section on a river, or under 2 % of it, where the other runs of its fish have ten times more, leaves it:
  early Stikine chinook the Iskut, North Thompson chinook the Bonaparte, Bulkley sockeye Babine Lake. Not where it holds the river's mouth or a whole
  tributary: the upper Fraser's chinook hold all of Isaac River, so they stay on the Cariboo and the Quesnel.
- A DFO survey filed under another code than the FWA's (Slesse, Tamihi, Sweltzer) finds its stream by name, within 15 km of the site: 45 more records.
- A lake is an area's own when half of the streams into it are: Takla, Owikeno, Long and Nitinat Lake say "Spawns in this watershed". Their middle
  point lies on land, outside the area.
- The build report names each run that lost sections (`psf_sections_spilt_by_river`) and counts the waters with no distance.

## Checked
- On the staging release's own river lines (codes and measures from the open B.C. stream data): Nechako 807 km at its lowest section's top, South and North Thompson 427, Clearwater 557,
  Stuart 874, Adams 490, Bowron 941, Cariboo 702, Morice 435, Kispiox 298, Okanagan 983, Kettle 1,182. All agree with the lengths added by hand.
- Runs gone: Quesnel "North Thompson" coho; Clearwater and North Thompson with the middle Fraser's runs; Zymoetz with the middle Skeena's; Morice with
  the Bulkley's; Bowron with the Fraser's pink. Kept: Nicola, Coldwater, Fulton.
- Not checked here: the real build. The cloud has no copy of the Foundation's areas.

- `runs_dfo_saw`, on rc.2's own river base, with the areas read back from the feed of December 21 (not the Foundation's drawings; for small creeks
  the nearest stream's area): about 220 sockeye waters get their lake's run on some or all of their pieces, about 520 others their area's coho,
  chum, pink or chinook. No run is lost whole; the Quesnel, Nechako and Stuart rivers list the same runs as before.
  Of the 105 runs (80 waters) that DFO's surveys spoke for, 72 are back, 2 have the right area's instead, and 31 stay away: neighbours' (Nanaimo and
  Stave chinook, Squamish chum), or not settled without the real areas. Raft River, Hemp and Tagetochlain Creek stay without: DFO calls their sockeye
  "summer", the Foundation's run is "early summer".

## How the feed is made again
Painted sections fall from 433,470 to roughly 100,000. The workflow `feeds-runtiming` refuses a fall of more than 10 % on purpose
(`feed/diff.py`), so the first run needs its `allow_shrink` reason: "T1859: small ponds and creeks no longer count as spawning places".
Only the owner starts it. After it: look at the Quesnel, Nechako, Owikeno (Washwash) and Babine (Fulton) on the Runs map.

The same again after `runs_dfo_saw` is merged: first with upload off (the report's `psf_sections_dfo_saw` lists the runs), then with upload on.

## Owner
- [x] 2026-12-28 — Keep a Foundation run wherever DFO has seen that salmon? "yes we ant to do that but maybe we shoul dgo through all the run timing
  info and make sure it all matches the location it is supposed to ?"
- [x] 2026-12-28 — Which of the other mistakes to fix as well (runs on another run's river, missing DFO surveys, the lakes' words)? "All three".
- [x] 2026-12-24 — Are these bugs? Yes to both, on the findings page. His note on r22-fish-1: "We should double check all the psf and dfo run code for
  correctness too".
- [x] 2026-12-24 — May the small ponds, and the creeks below them, go from the Runs map? His pick on the findings page (q-words-85): A, take the
  runs away there.
