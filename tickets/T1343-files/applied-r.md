# T1343 lane R: applied rewrites (strike any you do not want)

Branch `feat/T1343-r`; files under `app/packages/core/src/`. `{x}` is a slot. No line here states a rule (those: `## Questions`).

| file | today | new |
|---|---|---|
| regs/words.ts | The map can’t draw that part yet, so this page shows the rest of the {noun}. | The map cannot show that part yet. This page shows the rest of the {noun}. |
| regs/words.ts | Examples of how to interpret regulations | Examples of how to read the regulations |
| infoWords.ts | This water's facts could not be read. That is a fault, not missing data. | The app cannot show the facts for this water. The app could not read the facts file. This is an error in the app. The facts are not missing. |
| infoWords.ts | deepest charted line (tile sub) | deepest chart line |
| infoWords.ts | Launch, road and camping: public sites only, BC Recreation Sites and Trails. | The app shows boat launches, road access and camping at public sites only. The sites come from BC Recreation Sites and Trails. |
| infoWords.ts | Rainbow trout. Last seen 2016. Spawning seen. (screen reader) | Rainbow trout. Last seen 2016. Seen spawning. |
| infoWords.ts | {fish}: only the lower part | {fish} reach only the lower part |
| infoWords.ts | {fish} ({other} not modelled) | {fish} (no estimate for {other}) |
| infoWords.ts | There is a dam on this {noun}. Fish may not get past it. The model does not count dams. | There is a dam on this {noun}. Fish may not get past the dam. The app's fish map does not include dams. |
| infoWords.ts | This is a model from known barriers. It is not a count of fish. | The app's fish map comes from known barriers. The fish map is not a count of fish. |
| infoWords.ts | the {noun} flows through it | the {noun} flows through the lake |
| infoWords.ts | Tap a fish for its runs: dates, spawning or passing, DFO counts. | Tap a fish to see its runs. A run shows dates, spawning or passing, and DFO counts. |
| infoWords.ts | Boat launch next to private land: may be private. | A boat launch here may be private. The boat launch is next to private land. |
| infoWords.ts | 2 boat launches and 1 marina next to private land: may be private. | 2 boat launches and 1 marina here may be private. Each one is next to private land. |
| lakeFacts.ts | This release's lake depth data could not be read. That is a fault, not missing data. | The app cannot show lake depths. The app could not read the depth file. This is an error in the app. The depths are not missing. |
| lakeFacts.ts | A depth chart exists for this lake, but no lines are drawn | This lake has a depth chart. The map does not show the chart's lines. |
| lakeFacts.ts | Deepest charted line | Deepest chart line |
| lakeFacts.ts | Chart lines numbered in (then Metres / Feet) | Chart depths are in |
| lakeFacts.ts | Opens the Facts map on this lake with the depth chart on | Opens the Facts map on this lake, with the depth chart shown |
| mapKey.ts | Run, not now (Runs key row) | A run here, not now |
| mapKey.ts | Key to the colours: in the water now, passing through, a run here but not now, none recorded | What the colours mean: in the water now, passing through, a run here but not now, none recorded |
| mapKey.ts | Chart reaches past the Atlas shore | Depth chart goes past the dotted shore line |
| mapKey.ts | Shows every class on the map again | Shows all the colours on the map again |
| mapKey.ts | {label}, shown alone on the map. Tap to show every class. | {label}, shown alone on the map. Tap to show all the colours. |
| mapRail.ts | Your location could not be found. Try again outside, or check location is on. | The app could not find your location. Try again outside. Or check that location is on. |
| mapRail.ts | You're outside British Columbia. This app only covers B.C. waters, so your location won't help here — the map and regulations still work. | You are outside British Columbia. This app covers only B.C. waters. The map cannot use your location here. The map and the regulations still work. |
| mapRail.ts | Location access is turned off for this app, so At my location is not offered. | Location is off for this app. You cannot use At my location. |
| mapRail.ts | Your location is not available here, so At my location is not offered. | The app cannot get your location here. You cannot use At my location. |
| mapRail.ts | Your location could not be read, so no spot was started. | The app could not get your location. The app did not add a spot. |
| mapRail.ts | Save the places you fish: the water, the day, how the river and the weather were, and your notes and photos. … Saved on this phone and in its backup. Not on the website yet. | Save the places you fish. A spot keeps the water, the day, the river and weather, your notes and your photos. … Spots are saved on this phone and in the phone's backup. They are not on the website yet. |
| dayPicker.ts | Days before {day} can't be chosen. | You cannot choose days before {day}. |
| dayPicker.ts | Days after {day} can't be chosen yet. | You cannot choose days after {day} yet. |
| dayPicker.ts | {month}. Arrow keys move the day; Page Up and Page Down move the month (screen reader) | {month}. Arrow keys change the day. Page Up and Page Down change the month. |
| waterNav.ts | The parts of this water are not available | The app cannot show the parts of this water |
| runTiming.ts | {name}, shown. Long-press to show only {name} | {name}, shown. Press and hold to show only {name} |
| runTiming.ts | In the water: spawning or surveyed here | In the water: spawning or counted here |
| runTiming.ts | A run here, not in the water then | A run here, but not on this day |
| runTiming.ts | Each watershed group by its runs. Zoom in for the streams. | Each watershed group is coloured by its runs. Zoom in to see the streams. |
| runTiming.ts | Chinook peak: most groups in the water {days} | Chinook peak, {days}. Most watershed groups have this run in the water then. |
| runTiming.ts | Spawners counted (DFO; total, else adults) — tap a stream | Spawning fish counted by DFO. Total, or adults if no total. Tap a stream. |
| runTiming.ts | No counts: shown as such, never guessed | No counts. The app never guesses a count. |
| runTiming.ts | No {fish} run is recorded on this water. That is not the same as no fish. | No {fish} run is recorded on this water. No record does not mean no fish. |
| runTiming.ts | PSF dates are when fish enter fresh water. | Pacific Salmon Foundation (PSF) dates are when fish enter fresh water. |
| runTiming.ts | This water is about {n} km from the sea, so they reach it later. | This water is about {n} km from the sea. Fish reach this water later than those dates. |
| runTiming.ts | Counts are DFO's spawner estimates for the surveyed stream: total spawners and adult spawners are separate estimates, shown apart. PSF runs carry no counts here. | Counts are DFO's estimates of spawning fish in this stream. Total spawners and adult spawners are two separate estimates. The app shows the two estimates apart. PSF runs have no counts here. |
| runTiming.ts | Offline: the run timing saved on this device (built {date}). | You are offline. The app shows the run timing saved on this device, from {date}. |
| runTiming.ts | Run timing is out of date for this map, so it isn't drawn. | The app cannot show run timing on this map. The run timing is out of date. |
| runTiming.ts | Run timing could not be loaded, so it isn't drawn. | The app cannot show run timing. The app could not load the run timing. |
| runTiming.ts | No species is chosen, so no runs are listed here. Choose a species on the Facts map. | No runs are listed here. No species is chosen. Choose a species on the Facts map. |
| salmon.ts | DFO lists {n} places in Region {r} that this app's data does not hold yet. Check DFO's page. | DFO lists {n} places in Region {r} that are not in this app yet. Check DFO's page. |
| salmon.ts | DFO changed a row here that the app could not read, so its earlier answer is shown. Check DFO's page. | DFO changed a row here. The app could not read the change. The app shows DFO's earlier answer. Check DFO's page. |
| salmon.ts | DFO's rows behind these answers | The DFO rows these answers come from |
| salmon.ts | DFO changed the wording here — read their text | DFO changed the words here. Read DFO's text. |
| inseasonInbox.ts | The latest in-season notices could not be read by this version of the app. Shown: the last ones it read. | This version of the app could not read the newest in-season notices. The app shows the last notices it could read. |
| inseasonInbox.ts | The latest in-season notices could not be read by this version of the app ({n} of {of} could not be read). Shown: the last ones it read. | This version of the app could not read the newest in-season notices. The app could not read {n} of {of}. The app shows the last notices it could read. |
| inseasonInbox.ts | 1 in-season notice could not be read by this version of the app. It is not shown; the others are. | This version of the app could not read 1 in-season notice. The app does not show that notice. The app shows the others. |
| inseasonInbox.ts | {n} in-season notices could not be read by this version of the app. They are not shown; the others are. | This version of the app could not read {n} in-season notices. The app does not show those notices. The app shows the others. |

Left: the Facts tile names and road lines ("Salmon go up", "See down to", "you need a 4WD truck"; T1401 pick 12-04),
"species" in Runs, "rec site". Say if any should change too.

## Questions

Rule lines, not changed: today → proposal. Risk: what could change in meaning.

1. regs/words.ts CALM_LATER: "Not in force today. The map can’t draw these places yet, so check where you are." → "These
   rules do not apply today. The map cannot show these places yet. Check where you are." Risk: "in force" is a time word;
   "apply" can also be read as "not for this place".
2. regs/words.ts GEAR / BAIT / LIC: "· in force today", " (in force today)" → "· applies today", " (applies today)". Risk: as 1.
3. regs/words.ts WHERE_SIGNS: "Where: some spots, marked by buoys and signs. Look for signs." → "Only in some spots. Buoys
   and signs mark these spots. Look for the signs." Risk: "Only" is new; it says the rule is for those spots alone.
4. regs/words.ts TIMED_DAYLIGHT: "Daylight only: closed from {after} after sunset ({from}) to {before} before sunrise
   ({to})" → "Fish in daylight only. Closed from {after} after sunset ({from}) to {before} before sunrise ({to})." Risk: none
   to the times; "Fish in" makes it an order.
5. regs/words.ts NEVER_KEEP, NO_KEEP_TAIL: "No keeping at any time of year." → "You cannot keep them at any time of year."
   Risk: "them" must be the row's fish.
6. regs/words.ts SHORT_HOLD: "hold up to 2 days’ limits" → "you may have up to 2 days’ limits at once". Risk: "have" vs
   "hold" (possession, also at home).
7. regs/words.ts MULTI_PER_ANGLER: "Quotas are per angler per day, across every water you fish." → "Limits are for each
   person, each day. They count every water you fish that day." Risk: "quota" → "limit".
8. regs/words.ts MULTI_TOTAL: "{scope}’s {total} a day caps all the {group} you keep in {scope} today, whatever the water."
   → "You may keep {total} {group} a day in {scope}. The {total} counts every water in {scope} together." Risk: the cap
   reads as a permission.
9. regs/words.ts MULTI_SHARE: "The {share} {from} and any share from {other} are parts of that {total}, not additions to
   it." → "The {share} {from} and any share from {other} are part of the {total}. They do not add to the {total}."
10. regs/words.ts MULTI_OWN: "A water’s own rule can sit outside a share, but never outside the region’s total." → "A
    water’s own rule can be separate from a share. The rule is never more than the region’s total." Risk: "outside" →
    "more than".
11. regs/words.ts SHEET_SRC_SUB: "The more specific rule speaks first: this water, then from downstream, a named area, the
    region, then the province." → "The closest rule comes first. The order is: this water, downstream waters, a named
    area, the region, the province." Risk: "closest" vs "more specific" (which rule wins).
12. regs/words.ts ROLE / SAYS / LOSES: "Falls away with" → "Not needed because of"; "Doesn’t matter today (because of)" →
    "Not used today (because of)"; "Beaten by" → "Replaced by"; "Sets the number" / "Lowers the number" → "Sets the limit"
    / "Lowers the limit"; "Extra cap" → "Extra limit"; "Carry limit" → "Possession limit". Risk: which rule wins.
13. regs/words.ts BAIT.EXCEPTED: "allowed · the {elem} ban excepts it" → "allowed · the {elem} ban does not include it".
14. regs/words.ts METHODS: "not a lawful way to sport fish" → "not allowed for sport fishing"; "fly fishing only: nothing
    but the fly on the line, no float, sinker or attractor" → "fly fishing only. Only a fly on the line. No float, sinker
    or attractor."; " — not for trout or other game fish" → ". Not for trout or other game fish". Risk: "lawful" is law.
15. regs/words.ts OUTSIDE_BC: "This part of the water is outside B.C.: no B.C. rules apply." → "This part of the water is
    outside B.C. B.C. rules do not apply here."
16. regs/words.ts NYM_NOTE: "That part isn’t drawn on the map yet. It doesn’t apply to the rest of the water." → "The map
    does not show that part yet. This licence need is only for that part." Risk: "licence need" names what "It" was.
17. regs/words.ts LIC: "Needed while it’s classified: {period}" → "Needed while this is a Classified Water: {period}";
    ". Either one does" → ". Either one is enough"; "Check: part of this water is also marked “not a Classified Water”." →
    "Please check. Part of this water is also marked “not a Classified Water”."
18. regs/words.ts LIC exempt lines: "You’re exempt from: {docs}." → "You do not need: {docs}."; "You’re exempt from the basic
    angling licence." → "You do not need the basic angling licence."; "Nothing to buy: you’re exempt" → "You do not need to
    buy anything"; "Nothing is required of this angler here." → "This angler needs nothing here."; "{part}: you need {need}
    {doing}." → "In {part}, you need {need} {doing}." Risk: "exempt" is the law's word.
19. regs/words.ts EXCEPTION_REGIONAL: "Exception to regional quota" → "Exception to the region’s limit". TOGETHER: " Together
    these closures cover it:" → " Together, these closures cover that time:".
20. regs/decidedWords.ts INTRO: "Rules stack in layers: the region’s base rules first, then this water’s own rules, then
    any exceptions. A later layer can change an earlier one." → "Rules come in layers. First, the region’s base rules. Then
    this water’s own rules. Then any exceptions. A later layer can change an earlier one."
21. regs/decidedWords.ts WHY_* / OV_* / MOOT ("decides it", "beats", "replaces it", "stands"), e.g. "A closure decides it: a
    closure beats any limit that would let you keep fish." → "A closure sets the answer. A closure wins over any limit that
    lets you keep fish."; "{who} replaces it: a water’s own rule beats the region’s." → "{who} is used instead. A water’s
    own rule wins over the region’s rule."; "Nothing on this water changes it, so the base rule stands." → "No rule on this
    water changes the base rule. The base rule is used."; "{who} already decides these fish today." → "{who} already sets
    the answer for these fish today." Same pattern for all 12 lines. Risk: the order of rules must stay the same.
22. regs/decidedWords.ts labels: "Decides it" → "Sets the answer"; "Caps some fish" → "Limits some fish"; "Overridden" →
    "Replaced"; "Restates {who}’s rule" → "Says the same as {who}’s rule"; "All of B.C.: the province’s base rules" →
    "Base rules for all of B.C." (and the other "{name}: …" heads: the plain words first).
23. regs/decidedWords.ts TIDAL: "Tidal water: Fisheries and Oceans Canada’s tidal rules apply here, not the B.C. rules
    below." → "This is tidal water. Fisheries and Oceans Canada’s tidal rules apply here. The B.C. rules below do not apply."
24. salmon.ts varies: "Varies along this water" / "Differs along this water. Tap a stretch on the map for its own answer."
    → "Different along this water" / "The salmon answer is different along this water. Tap a stretch on the map to see its
    answer."
25. salmon.ts in-part lines (open, catch and release, check, to be determined), e.g. "DFO opens salmon in a part of this
    water the map can’t draw yet: check DFO for where. Everywhere else, follow this page." → "DFO opens salmon in one part
    of this water. The map cannot show that part yet. Check DFO to see where. Everywhere else, follow this page."
26. salmon.ts notes: "Salmon are set by DFO, not the provincial regulations above. Both apply." → "DFO sets the salmon
    rules, not the provincial regulations above. Follow both."; the rule-book variant the same way. Risk: "Both apply".
27. salmon.ts gearSalmonOnly: "Gear for salmon fishing: the B.C. gear rules below, and DFO's conditions" → "Gear for salmon
    fishing. Follow the B.C. gear rules below and DFO's conditions."; legend.check: "To be determined by DFO, or a DFO row
    the app could not read" → "DFO has not decided yet, or the app could not read the DFO row".
28. dayPicker.ts: "Only days in {year} can be chosen: the regulations here are one calendar year." → "You can choose only
    days in {year}. The regulations here are for one calendar year."; "Days after {day} can't be chosen: these regulations
    end then." → "You cannot choose days after {day}. These regulations end on {day}." Risk: the end date is said twice.
29. access.ts no-access banner: "{Some} of {it} is in {names}, closed to the public. The regulations below don't give you
    access." → "{Some} of {it} is in {names}. That land is closed to the public. The fishing rules below do not let you
    enter that land." Risk: a legal access claim.
30. inseasonInbox.ts notOnMapNote: "I have not placed this change on the map yet. Check it before you fish." → "We have not
    placed this change on the map yet. Read the notice before you fish." Risk: "I" may be on purpose.
