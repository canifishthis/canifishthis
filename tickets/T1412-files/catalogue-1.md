# T1412 — Open tickets catalogue (2026-12-04), page 1 of 3

Key: size S under half a day, M 1-2 days, L up to a week, XL more. Whose: Claude, owner, or both.
"waits on" = what must happen first (owner answer, another ticket, a release). "unblocks" = what this frees.
"owner ask" = the ticket has an open owner line (a question or a check only he can do).
Order in a group: ready and angler-visible first, then by size. Ready means nothing to wait for.

Counts: 1. Regulations correctness 33; 2. Map 30; 3. App screens and words 36; 4. Crashes, updates, push, iOS /
Android platform 22; 5. Data sources, gauges, names, stocking, depth 25; 6. Release, store, web and search engines 31;
7. Build, CI, tests, tooling 39; 8. Review tools 3; 9. Feeds worker 7; 10. Benched 9; total 235.

## Regulations correctness (what the app says is legal: bindings, reader, reach, salmon, rulings) (33)

- T677 · S · Claude · Next rebuild leftovers: name rule, by-place binding
- T771 · S · Claude · Salmon chain order: side-stream counts, equal places
- T795 · S · Claude · Fraser, Kotcho, Cold Fish lakes read closed all year
- T810 · S · Claude · Trout and char table: remaining follow-ups
- T880 · S · Claude · A DFO exception without "and tributaries" leaves out a stream
- T1243 · S · Claude · Annual quota beside its own row's dated release
- T1248 · S · Claude · Kinbasket Lake tributaries row misses 235 km
- T1280 · S · Claude · "No document listed" where no licence is needed; Swift River
- T782 · M · Claude · Data faults found by the trout display review
- T827 · M · Claude · A fresh agent tries to break every salmon rule against DFO
- T840 · M · Claude · A salmon verdict's short text carries its own condition
- T1140 · M · both · A water's plain link opens one part's rules, unnamed
- T1406 · M · Claude · Every Classified Water part drawn on the map
- T708 · S · owner · Missing-cuts audit fixes: Pitt, Ruby Creek, Gagnon — waits on owner answer · owner ask
- T1158 · S · owner · Standing-rulings page of the owner's answers — waits on owner reads docs/OWNER-RULINGS.md ·
  owner ask
- T1178 · S · Claude · Nation Arm closure reaches up the Nation River — waits on T1177
- T1199 · S · both · Reserve and park cut rule — waits on owner answer on park naming · owner ask
- T1245 · S · Claude · "Eco Reserve" wording follow-ups
- T1246 · S · owner · Turner Creek filed under Noons Creek by a code fault — waits on owner answer · owner ask
- T1359 · S · owner · Williston zone A rule reaches tributaries outside its units — waits on owner answer · owner ask
- T631 · M · both · Reach run: follow-ups from T546 — waits on owner words
- T668 · M · both · DFO place covering one river stretch in two regions — unblocks T669; waits on owner answer · owner
  ask
- T974 · M · owner · Classified Waters "may need" note: clean up — waits on a CO answers · owner ask
- T981 · M · owner · Municipal no-fishing waters (Lost Lagoon, Beaver Lake) — waits on owner answer
- T1149 · M · both · A park rule reaches far outside the park (Strathcona) — unblocks T1277; waits on owner answer ·
  owner ask
- T1168 · M · both · Bring data up to the republished book (Cowichan, Heber) — waits on owner answer · owner ask
- T1179 · M · both · Adopt the August 2026 book by hand — waits on re-cut data build
- T1257 · M · both · Steelhead barrier list: streams above a barrier — waits on owner answer · owner ask
- T1259 · M · owner · River mouths defined by signs in DFO salmon places — waits on owner answer · owner ask
- T679 · L · Claude · Each decision in its own stage (all but tidal) — waits on owner diff approval
- T1151 · L · both · Simplify small braids and side channels in the atlas — waits on owner answer · owner ask
- T1177 · L · both · Audit data build in the 0.10.0 re-cut: rulings P5-P11, O1-O17 — unblocks T1088, T1106, T1118,
  T795; waits on answers diff for owner · owner ask
- T1279 · L · both · Cross-border tributary rule: check every basin — waits on owner answer · owner ask

## Map: drawing, speed, engine, tiles (30)

- T733 · S · Claude · Switching to Run timing tab holds the screen 0.25 s
- T1091 · S · Claude · Fresh Standard map fetches only the salmon head
- T1264 · S · Claude · The map comes back to the same spot after a reload
- T1363 · S · Claude · Info's "modelled fish up the river" misses the canal part
- T885 · M · both · Every DFO place on the map: 14 active lake parts
- T1266 · M · Claude · Web: map ignores a first tap for 12 s on a slow line
- T1376 · M · Claude · The map lags when panning around (production report) — unblocks T1155
- T1029 · L · Claude · One-bank DFO places: one-side stripe on the Salmon map
- T79 · S · both · Coming-soon layers: imagery corridors and pools — waits on T1155 (imagery); pools parked
- T695 · S · Claude · Measure what depth-from-z8 did to tile sizes — unblocks T699; waits on T699
- T1024 · S · owner · Odd highlight on Gravel Slough lake — waits on owner answer · owner ask
- T1074 · S · Claude · AGENTS rule 28 says layers come from one file; code differs
- T1391 · S · Claude · Measure how late per-tile labels arrive through JS — waits on T1155
- T699 · M · owner · Trim the map tiles and basemap — unblocks T461, T389, T695, T1324; waits on owner answer; T695
- T741 · M · Claude · Faster and lighter on iPhone and Android — waits on phone proof
- T857 · M · Claude · Revisit the Rust port of MapLibre Native — waits on phone SDKs for mln-rs
- T1125 · M · both · One-bank closures (T1029): leftovers — waits on owner answer · owner ask
- T1319 · M · both · A side channel with its own rule shows whenever its river shows — unblocks T1320; waits on T1146
- T1320 · M · both · A lake on a river shows as long as the river does — waits on owner confirms rule; T1319
- T1322 · M · both · The map lags when panning (and pop-in at edges) — waits on T1154 · owner ask
- T1324 · M · both · How Windy keeps a map offline in little storage — waits on T1154; owner picks from list
- T1378 · M · Claude · Satellite on every map: a switch on each map — waits on owner answer
- T1394 · M · both · Far too many "tidal water" labels, and doubled place names — waits on tile rebuild
- T492 · L · Claude · Stream colours chosen on the GPU — waits on T1376 measures first
- T1119 · L · both · Boat launches and docks on the basemap — waits on owner answer · owner ask
- T1154 · L · both · Engine seam for the phone map and an imagery provider — unblocks T1155, T1322, T1326; waits on
  owner answer · owner ask
- T1155 · L · both · Trial: Mapbox map engine on the phone apps — unblocks T1386, T1391, T1387; waits on owner answer;
  T1154 · owner ask
- T1180 · L · both · Lake zones: design for a clean way to draw them — waits on owner answer · owner ask
- T1204 · L · both · Hillshade on the base map — waits on T1154
- T1260 · L · both · Side-channel loops that a creek flows into — waits on owner answer · owner ask

## App screens and words (UI, search, spots, conditions, info, rules card) (36)

- T552 · S · Claude · Run timing: floor checks and error bodies read as errors
- T797 · S · Claude · Printed rules the page never shows ("No angling from powered boats")
- T1075 · S · Claude · Gear line "Not allowed: Water insects and crayfish" reads odd
- T1100 · S · Claude · Sources and licences: open-source notices missing
- T1111 · S · Claude · More page refreshes by pulling down
- T1292 · S · both · Help clean-up
- T1377 · S · Claude · Android: keyboard covers some search results
- T1379 · S · Claude · Spot page: tapped forecast day does not show it is selected
- T1380 · S · Claude · Rules words: glossary buttons hard to tap; Sources words
- T1407 · S · Claude · "Fishing more than one water today?" sheet words
- T883 · M · Claude · "How this was decided" for every fish: one readable layout
- T1303 · M · Claude · Switching map tab: menu at once, colour follows faster
- T1403 · M · Claude · Text sizes from tokens; depth lines follow Depth unit
- T1051 · S · owner · Gear tab says nothing about treble hooks — waits on owner answer
- T1126 · S · both · Water closed part of year by one rule says it once — waits on owner answer; data release · owner
  ask
- T1196 · S · Claude · mergeNav takes joined span ends from the pieces that have them — waits on release
- T1338 · S · Claude · Spots: drop the pre-0.11.0 spots file from phone backup — waits on release after 0.11.0
- T1354 · S · both · Info tab: launches near private land as "possibly private" — waits on T1351 release; phone look
- T1408 · S · both · Conditions foot gives the map more room — waits on owner look
- T1082 · M · both · Star-rating prompt that stays out of the way — waits on owner answer; T1046 · owner ask
- T1095 · M · both · Record fish measurements on a saved spot — waits on owner answer
- T1105 · M · both · Sources technical detail shows the inherited value — waits on data release
- T1109 · M · both · First download asks before using mobile data — waits on owner answer · owner ask
- T1162 · M · both · Fish ID: a guided key on the picture guide — waits on owner answer
- T1189 · M · both · Info tab in place of Runs tab: runs, stocked lakes, depth — waits on owner answer · owner ask
- T1206 · M · both · Gauge chart time ranges: 72 h, 1 week, 1 year — waits on owner answer · owner ask
- T1306 · M · both · More shows only what applies — waits on owner answer
- T1345 · M · both · Rules card calendar: a mark at every rule change — waits on owner answer
- T528 · L · both · Flood and hazard advisories in Conditions — waits on owner answer
- T714 · L · both · Share a saved spot, and a group of spots — waits on owner answer
- T890 · L · both · Word density: measure every page, cut the dense ones — waits on owner answer
- T1054 · L · both · Tides: a tide condition and forecast layer — waits on owner answer
- T1287 · L · both · Conditions map and forecast tiles coloured by five bands — waits on owner word on credits
- T1317 · L · both · Spots: a spot apart from its visits, folders, clearer page — waits on phone proof; release
- T1318 · L · both · Better best-day prediction for a spot — waits on T1317
- T1343 · L · both · Plain ESL-friendly words: audit every string in the app — waits on owner answer

## Crashes, updates, push, iOS / Android platform (22)

- T1060 · S · Claude · App robustness: error boundary and three stale states
- T1093 · S · Claude · Location settings error is not handled
