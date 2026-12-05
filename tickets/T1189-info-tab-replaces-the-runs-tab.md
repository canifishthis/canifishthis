# T1189 — An Info tab in place of the Runs tab: runs, stocked lakes, depth charts and more (design)

Status: OPEN — design settled 2026-11-28 (structure 2026-11-27; Conditions foot C, round 5, 2026-11-28 08:03); in the build (-ee, from 2026-11-28 08:08); the owner: "0.10.0 waits for it" (2026-11-28 ~01:22); prototype branch `proto/T1189-info-view` is local and never merged; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1189 | An Info tab in place of the Runs tab: runs, stocked lakes, depth charts and more (design) | OPEN — design settled (foot C); in the build; 0.10.0 waits for it; owner: see ## Owner | — | the build (web, then native), his look at the proposals marked below; plus T1297 (merged) |

## The thread of 2026-11-27/28 (his words verbatim, in order; "Reading:" is the planning chat's)
- Source (2026-11-26 ~17:50): "changing the runs tab to be info tab where runs will be part of it but it will also be where the stocked lakes, bathy maps/charts etc etc live".
- Opening idea (2026-11-27): "We also should have an agent scope out changing runs into the info map where the stocking layer and bathy/chart layer
  also live alongside runs? Then kap could be turned into rules or similar. Can we think about that would it make sense? We want to figure out the best
  place to display all our info items that might open different cards. Then info could become a new tab in the card between conditions and map? Where
  it will hold runs stock info, bathy map stuff etc? I don't know if this is a good or bad division. Could you ask a fresh agent without being poisoned
  what it thinks is best (ask a few even) then come back with proposals". Three fresh agents; options A-D on one sheet.
- On the sheet: "Why would info not contain runs though?  Also we could work on a better way to have salmon vs game fish switching in the rules view
  etc. could we have the agent try to come to an agreed best option then present that as a proposal with layouts". The three agents agreed one
  structure. Reading: bar Rules · Conditions · Info · Spots · More; pickers Rules [Trout & char | Salmon], Conditions [Flow | Level | Temp], Info
  [Runs | Stocked | Depth]; card Rules · (Conditions) · Info · Map; Stocked and Depth leave the Rules map.
- On the agreed proposal: "Yes this structure except can we have another fresh agent try to integrate this into the app as a proposal to show what
  it looks like (not actually interesting it but like using the real UI and modifying it to show it ?"; the salmon switch: "I don't mind the
  bottom but I would like to see other ideas too"; then "comparre s1 and s2 in real ui look".
- Prototype round 1: "S1, slimmer"; finds: "Tidy the foot of the map, Stronger Depth colours, Drop the lone "Colour the water by", this is in the
  new proposal not implemented yet".
- Round 2: "the s1a is best so far but attribution location is weird and the ay conditions go simplified makes it less functional. that needs more
  work I want it simplified but we need to make the graph good. it wasnt good to begin with but we want it to be useful. 4b is way better then 4a...
  would it be worth making it so runs if multiple fish are selected easier to see what is happening color wise?". Depth colours: "choose what you
  think is best to start and we will see in website later" (the planning chat chose D2, navy + orange, as a proposal).
- Round 3 (2026-11-28): Conditions: "okay so i like the c3 bar with fri mon now on it. but i think we could work on the graph in c1 too. instead it
  could be a bar plot that is in y 0 is median then below is low (goes down) and above is goes up ... also remove a lot of words on all options. then
  give another round of items. the plot is for the watershed or all visible changes not sure the best option to choose. probably visible plus buffer?
  bit water shed might make more sen statistically. either way no expand or collapse"; Runs: "Leave Runs as today"; the credit: "we want it on
  the map so maybe in line with the option selector but have map behind them and no text in the line".
- T634's lakes-only "Lake" tab (2026-11-11) is superseded by this Info tab ("Yes this structure ...", 2026-11-27).


## The answers of 2026-11-28 (his words verbatim; "Reading:" and "Planning chat's call:" are the planning chat's, not his)
- 2026-11-28 ~01:22 (dialog): Q "The Info / Conditions restructure (new bar: Rules, Conditions, Info, Spots, More) is not designed to the end yet.
  Does 0.10.0 wait for it?" → "0.10.0 waits for it". Reading: a 0.10.0 release blocker (design rounds, then web and phone build, his look).
  Also 2026-11-28 01:14, on the items not blocking: "also once this is nailed down it goes into 0.10".
- 2026-11-28 01:31: "new planning chat will finish the condition redesign etc tomorrow when i am back. we can hold it and save all info on it so far."
  Reading: round 4 (cut into eight pictures) is held, not asked overnight.
- 2026-11-28 01:37 (to the new planning chat): "conditions proposal could be improved to use a more windy styl. we want really easy to read ui for knowing what
  it is saying". Planning chat's reading: "windy" = the Windy weather app's way of showing things (a colour scale with numbers on it, a day strip you slide
  along, the value said in plain words); the goal is a foot anyone reads at a glance. Round 4 was not asked as it stood; round 5 was built on this.
- 2026-11-28 08:03 (dialog, three pictures; round 5 options: A the Windy way / B sentence + bars / **C forecast row (Recommended)** / Another round; asked with
  the note: new short words Very low to Very high, pale "forecast unsure" days, Level no forecast, Temp no normal, Change chips dropped for now):
  "C: forecast row (Recommended)". So the Conditions foot is C (prototype commit 5ac6897ae on `proto/T1189-info-view`, never pushed); T1189 goes to build.
- Build, 2026-11-28 08:08: -ee builds it (web stacked on T1269 then T1270, the Conditions foot as its own lane, native after the web review).

### Build decisions that are the planning chat's calls (proposals for his look, none asked)
Stocked segment hidden until a release has stocking data; the "Cond." short tab word; the chip "Key"; a nameless reach gets an Info tab (ungauged lakes keep
their Conditions tab); "Run timing is not available here."; heading "Fish runs here"; a one-segment Info picker drawn as a plain label; picker words Temp,
Runs / Stocked / Depth; Layers sheet keeps "Show" as a second control for the same setting; desktop: the map-credit (c) stays in the map corner and the open key
is the default; the "forecast unsure" threshold 0.5 (a day counts only if the gauges that voted for Now weigh at least half of Now's weight there; it can only
mean coverage, and the word may mislead); the short band words; the sentence rules; days shown = Now + 7 (the feed stops at day 8); no watershed outline flash
(no tile layer for it); depth key words = the depth tint lane's newer words (B: hide the "Chart only" row until a lake uses it). Salmon switch: "S1, slimmer"
(2026-11-27 23:35) goes in as S1 lines + fold. Deploy order: the feeds worker must be on production (the owner's `deploy/prod/feeds.sh`) before any app build
with the Info tab ships; a worker that does not know view `info` refuses crash reports (HTTP 400).

### The Conditions foot as built (lane iii, second review): proposals for his look, none asked
A tile is the map's own colour at its percentile (so a Normal tile can be amber or blue; a key note says so), arrows are chevrons and a dot (not the sheet's
solid triangles), the lit day is ringed in ink (not purple), a pale tile is 30% of its colour over the card with a dashed edge, the sentence wording as built.
The panel header's day picker and the water card's day list now offer Now to +7 like the row (the card loses +8 to +10; under Level it lists Now alone);
Change is dropped everywhere a day is picked, and a link naming Change or a day past +7 opens on Now. 8 tiles fit 360 px (the row bleeds into the foot's edges);
narrower, the row scrolls with a tile cut in half as the cue. Store shot 12-cond-change is retired in the drivers (the owner decides its re-shoot). Left for a
later cleanup: the Change code that nothing can reach now (core conditions.ts, ui panel/change.ts and donor.ts, data panel.ts, ConditionsPanel, DonorPanel, the
`change` colour domain). Owed: the request-walk pin for "conditions | a forecast day" (the walk could not run: its tracker never sees the maplibre worker finish).

## Owner
- [x] 2026-11-28 — Prototype round 4 (held at his word, 01:31) then round 5: the Conditions foot → "C: forecast row (Recommended)" (2026-11-28 08:03). The design is settled; the build runs.
- [x] 2026-11-28 — His look at the planning chat's build calls listed above, on staging pictures. Default: they ship as built. → "Accept all 9 (Recommended)" (2026-12-04): accepted as shipped (T1412)
- [x] 2026-11-29 — Emulator look at the Info tab: a charted lake (map pinned, scroll), a lake with no chart, a river. (from T1297) → "Accept all 9 (Recommended)" (2026-12-04): accepted as shipped (T1412)

## Merged in 2026-12-04 (T1412)

### T1297 — The water card's Info tab, a laid-out page (from T1297-info-tab-page.md)
Status was IN PROGRESS: built and shipped in 0.10.0 (way A); the polish pass waits for T1332 (owner 2026-11-29: data
first, then UI proposals). Commits: none listed.
Owner 2026-11-29 (verbatim): "Wait this feels like it would be really gross to look at on real release." / "We don't want to do any proposal we just want a clean UI/ux that matches current style. ... Also could make stuff collapsible etc. add any info you think a fisher would want." / "I meant a second map like how the gauge pathway has its own map? But this one just shows the single charted water and basemap? ... The map would be at top etc. also we want to make sure we have a really well layed out info style here and should take inspiration in how to lay out data like that from other apps. Still lno proposal I will trust" / "The map should maybe be pinned to top for lakes? Also for streams I don't think we need the map in info. Could revisit later but it is only needed for lakes with charts right now".
Built: a charted lake pins the gauge page's `MiniMap` (Depth through the shared style) above the scroll; under it a key
strip and folding sections Fish runs, Depth chart (deepest charted LINE in metres and feet, chart date, units, Show on
map), About this water (kind, area, links across). A lake with no chart and a stream: no map, no Depth section.
`lake-facts` is `lakes/2` (deepest line, year, units); `Water.areaHa` reads `item.area_ha`.
Left: the polish pass after T1332 (data first, then a clean look that matches the current style, no proposals; inspiration
from how other apps lay out data like this); the emulator look (owner line moved to the Owner block above).
