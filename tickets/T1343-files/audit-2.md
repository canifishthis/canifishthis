# T1343 audit list, page 2 of 3 (2026-12-04, read-only audit of feat/ui-sweep; rewrites are proposals)

## Conditions (conditions.ts, gaugeSide.ts, standing.ts, change.ts, basinDays.ts, trace.ts, routeMap.ts)

core/src/conditions.ts:361 | The live readings did not arrive. | We could not get the live readings. | passive | no
core/src/conditions.ts:364 | This lake has its own gauge, read here directly; nothing is estimated for it from other water. | This lake has its own gauge. We show its real reading. Nothing is estimated. | semicolon, 2 ideas | no
core/src/conditions.ts:372 | The gauges here have a flow forecast this far ahead, but no level forecast ranked against their record. Show Flow to see it. | These gauges forecast flow for this day. They have no level forecast we can compare with past years. Tap Flow to see it. | "ranked against their record", "Show Flow" | no
core/src/conditions.ts:377 | The gauges here have a forecast this far ahead, but no record to compare it with. | These gauges have a forecast for this day, but no past years to compare it with. | "record" | no
core/src/conditions.ts:367 | No forecast for the gauges here reaches this far ahead. | The gauges here have no forecast for this day. | "reaches this far ahead" | no
core/src/conditions.ts:382,383 | The gauges here report water level only today, not flow. Show Level to see their reading. | These gauges measure water level today, not flow. Tap Level to see it. | wordy | no
core/src/conditions.ts:398 | No forecast is running for the gauges here now. The River Forecast Centre's models are seasonal, so out of season there is no expected change to show. | There is no forecast for these gauges now. The River Forecast Centre only makes forecasts in some months. So there is no expected change to show. | "running", "seasonal", "out of season" | no
core/src/conditions.ts:338 | No forecast is running for this gauge now. | There is no forecast for this gauge now. | "running" (also 595, 656, gaugeSide.ts:62) | no
core/src/conditions.ts:143 | {day}: this gauge has a flow forecast but no water level forecast. Show Flow to see it. | {day}: this gauge forecasts flow, not water level. Tap Flow to see it. | label, wordy | no
core/src/conditions.ts:147 | No gauge here reports flow today, so the gauge shown is chosen on water level. | No gauge here reports flow today. We chose the gauge by water level. | 2 ideas, "chosen on" | no
core/src/conditions.ts:150 | Level only: no flow is measured here. | Water level only. No flow is measured here. | label colon | no
core/src/conditions.ts:193,202 | (ranked on water level) / (ranked on flow) | (compared by water level) / (compared by flow) | "ranked" jargon (used ~25 times: 215, 217, 598, 66 etc.) | no
core/src/conditions.ts:215-217 | Ranked at {x}; this reading {y}. / This reading has not been ranked yet. | Compared at {x}. This reading {y}. / We have not compared this reading with past years yet. | "ranked" | no
core/src/conditions.ts:257 | Flow vs. past years, this date | Flow compared with past years on this date | abbreviation "vs." (also basinDays.ts:21) | no
core/src/conditions.ts:276,328 | The gauges behind this estimate | Gauges used for this estimate | "behind" | no
core/src/conditions.ts:296 | Offline — measured line as of {time}, saved on this phone | No signal. This line was saved on this phone at {time}. | dash, "as of" | no
core/src/conditions.ts:308 | ← drag here to move along → | Drag to move along the chart | arrows, "move along" | no
core/src/conditions.ts:310 | Pinch to zoom, tap or drag the bar to read | Pinch to zoom. Tap or drag the bar to read values. | compressed | no
core/src/conditions.ts:321 | no normal range (short record) | no normal range: too few years of data | "record" | no
core/src/conditions.ts:332 | River flow against its normal range | River flow compared with normal | "against" | no
core/src/conditions.ts:460 | {ratio}× apart | {ratio} times different in size | "apart", × | no
core/src/conditions.ts:575 | counts for {pct} of the estimate | gives {pct} of the estimate | "counts for" idiom | no
core/src/conditions.ts:591 | Not a real-time gauge. | This gauge does not give live readings. | "real-time" | no
core/src/conditions.ts:592 | Has a flow forecast this far ahead, but no level forecast ranked against its record. | It forecasts flow for this day, but not level that we can compare with past years. | "ranked against its record" | no
core/src/conditions.ts:598 | Reporting, but its reading cannot be ranked today. | It reports, but we cannot compare today's reading with past years. | "ranked" | no
core/src/conditions.ts:631 | last report not known | last report date unknown | passive | no
core/src/conditions.ts:658 | {kicker}: {station} · {station} | {kicker} ({stations}) -- put the plain phrase first | "Kind: name" label | no
core/src/conditions.ts:672 | When it last reported is not known. | We do not know when it last reported. | passive | no
core/src/conditions.ts:677,769 | drains {catchmentLabel} / this spot drains {x} | the land that drains to it covers {x} / the land that drains to this spot covers {x} | "drains" used as a noun; "catchment" jargon (QUESTION: does a "river basin" read better?) | no
core/src/conditions.ts:694 | it drains almost exactly the same country | it is on a river almost the same size as this one | "country" | no
core/src/conditions.ts:695 | it is {n}% as informative as a gauge on this very water | it is about {n}% as useful as a gauge on this water | "informative", "very" | no
core/src/conditions.ts:696 | it sits downstream, so it carries extra water | it is downstream, so it has more water than this spot | "sits", "carries" | no
core/src/conditions.ts:699-701 | it has only {n} years of record, so it counts {p}%. Counts this much because … | it has only {n} years of data, so it counts for {p}%. It counts this much because … | "record" | no
core/src/conditions.ts:711 | {n} per cent of the answer | {n}% of the estimate | "per cent" vs "%" mixed; "answer" | no
core/src/conditions.ts:752-753 | {Word} — {confidence}, forecast from {n} gauges nearby. | {Word}. {Confidence}. Forecast from {n} gauges nearby. | dash, 3 ideas | no
core/src/conditions.ts:775 | {n} of these gauges could not be placed on the map. They still count toward the answer. | We could not show {n} of these gauges on the map. They still count in the estimate. | passive | no
core/src/conditions.ts:850 | Measured {side} {lake} — the lake smooths changes, so read it loosely. | Measured {side} {lake}. A lake changes slowly, so treat this number as rough. | "smooths", "read it loosely" | no
core/src/conditions.ts:875 | These gauges expect different things. The range above is the honest answer rather than their average. | These gauges disagree. The range above shows this. It is not an average. | "honest answer" | no
core/src/conditions.ts:917 | {n} {unit} stage | {n} {unit} water level | "stage" is jargon | no
core/src/conditions.ts:931 | This station has no envelope in this quantity, so there is no season to draw it against. | We have no normal range for this gauge, so we cannot show it against the season. | "envelope", "quantity", "station" | no
core/src/conditions.ts:933 | This station published no recent readings. | This gauge has sent no recent readings. | "published" | no
core/src/conditions.ts:951-953 | {model} run{when} · {n}-day outlook · issued {t} | {model} forecast made {t} · {n} days ahead | "run", "outlook", "issued" | no
core/src/conditions.ts:982 | · median {x} | · normal {x} (QUESTION: "median" means the middle value; "normal" may be easier but is less exact) | "median" jargon | no
core/src/gaugeSide.ts:57 | ESTIMATING FROM OTHER WATERS | ESTIMATE FROM OTHER WATERS | grammar | no
core/src/gaugeSide.ts:62-72 | with no forecast running / not counted this far ahead / not reporting or not ranked | with no forecast now / not used for this day / not reporting, or no past years to compare | "running", "ranked" | no
core/src/gaugeSide.ts:145 | {n} estimating from other waters | {n} on other waters, used for the estimate | gauges "estimating" is odd | no
core/src/gaugeSide.ts:155 | There is no gauge on this water, so no conditions were recorded. The nearest gauges are on much bigger rivers, so their numbers would be wrong here. | This water has no gauge, so we have no conditions. The nearest gauges are on much bigger rivers. Their numbers would not fit here. | passive, "would be wrong" | no
core/src/gaugePage.ts:94 | This gauge is not matched to a water we cover. | We do not link this gauge to any water in the app. | passive | no
core/src/gaugePage.ts:98 | This gauge's details could not be read. | This gauge's details could not be loaded. | "read" | no
core/src/gaugePage.ts:87 | Waters this gauge serves | Waters this gauge measures | "serves" | no
ui/src/gaugePage.ts:45 | The live feed has no report from this gauge. | There is no live reading from this gauge. | "feed" jargon | no
core/src/standing.ts:90,91 | lower than almost every day on record / lower than {n} days in 10 | lower than almost all past days / lower than {n} of every 10 past days | "on record", "days in 10" compressed | no
core/src/standing.ts:97,98 | almost all days higher / {n} in 10 days higher | higher than almost all past days / higher than {n} of every 10 past days | compressed | no
core/src/standing.ts:118,121 | lower than 8 days in 10 to lower than 9 days in 10 | lower than 8 to 9 of every 10 past days | repeated phrase | no
core/src/standing.ts:134 | There is a reading here, but no record to compare it against. | There is a reading, but no past years to compare it with. | "against" at the end | no
core/src/standing.ts:135 | {standing} for the date | {standing} for this date | grammar | no
core/src/standing.ts:149 | 9+ in 10 days higher / 9+ in 10 days lower | higher than 9 or more of every 10 days / lower than 9 or more of every 10 days | "9+" | no
core/src/change.ts:144 | more than 100× today's flow | more than 100 times today's flow | "×" symbol | no
core/src/change.ts:261 | ELF is a low-water model: it carries the river's recent fall forward and has no rain or snowmelt in it, so it cannot see a rise coming. (also 421) | ELF is a low-water model. It continues the river's recent fall. It does not use rain or snow melt, so it cannot predict a rise. | "carries forward", "see a rise coming" | no
core/src/change.ts:409 | Each day's highest forecast flow against today's, from {a} to {b} | Each day's highest forecast flow compared with today's, from {a} to {b} | "against" | no
core/src/change.ts:445 | Each gauge's forecast is read day by day for its largest rise or fall over the next 7 days, against its own forecast for today. The figure for this spot combines them the way every estimate here does, so the gauges behind it may peak on different days. | For each gauge we find the biggest rise or fall in the next 7 days, compared with its own forecast for today. The number for this spot joins them, like every estimate here. So the gauges may peak on different days. | 3 ideas, passive | no
core/src/change.ts:379 | At its highest, from {8 days in 10} today to about {9 days in 10} | At its highest, it goes from {x} today to about {y} | compressed | no
core/src/basinDays.ts:21 | Flow vs. past years, by day | Flow compared with past years, by day | "vs." | no
core/src/basinDays.ts:29 | — no gauge in this watershed reads that day | No gauge in this watershed has a reading for that day | dash, "reads" | no
core/src/basinDays.ts:31 | No watershed group is on the map / This water is in no watershed group | This water is not in a watershed on the map (QUESTION: "watershed group" is a B.C. data term; does the plain word work?) | jargon | no
core/src/basinDays.ts:35 | {name} watershed, standing by day | {name} watershed, by day | "standing" | no
core/src/basinDays.ts:217 | {name}: no gauge feed to read | {name}: no live gauge data | "feed" | no
core/src/basinDays.ts:235 | only gauges with too short a record forecast this day | only gauges with too few years of data forecast this day | "record" | no
core/src/basinDays.ts:359 | Pale days: {word} | Pale days mean: {word} | "Kind: text" | no
core/src/trace.ts:353-357 | How this spot reaches the gauge / on the reach / at the top of this reach / at the foot of this reach | How this spot connects to the gauge / on this stretch / at the upper end of this stretch / at the lower end of this stretch | "reach", "foot" | no
core/src/trace.ts:384 | {gauge} is just upstream, {on}: water here has already passed it. | {gauge} is just upstream, {on}. Water at this spot has already flowed past it. | colon | no
core/src/trace.ts:388 | This reach drains through {gauge}. | Water from this stretch flows past {gauge}. | "drains through" | no
core/src/routeMap.ts:159 | scaled by drainage ({r.apart}) | adjusted for river size ({r.apart}) | "scaled", "drainage" | no
core/src/routeMap.ts:164 | {where}, which joins this water {at}{far}; {scaled}. | {where}. It joins this water {at}{far}. The number is {scaled}. | semicolon, compressed | no
core/src/routeMap.ts:172 | no mapped path joins it to this water, so it stands in for it by similar country; {scaled}. | No mapped river joins it to this water. We use it because the land is similar. {scaled}. | "stands in for it", "country" | no
core/src/likeVisit.ts:138 | How alike each of the next five days looks to the day you were here. The river's flow and the rain in the three days before count most, then cloud and air pressure, then air temperature and wind. | Shows how similar each of the next 5 days is to the day you were here. The river flow and the rain in the 3 days before count most. Then cloud and air pressure. Then air temperature and wind. | "alike", long | no
core/src/likeVisit.ts:141 | No river forecast reaches this day, so its flow is today's reading carried forward: less certain. | There is no river forecast for this day, so we use today's flow. This is less sure. | "carried forward", colon | no
core/src/likeVisit.ts:148,149 | No flow then to compare: scored on the weather only. | No flow to compare. The score uses weather only. | colon | no
core/src/likeVisit.ts:153 | Nothing was recorded at this visit to compare with: no flow, no weather. | This visit has no flow or weather saved, so we cannot compare. | colon, passive | no
core/src/likeVisit.ts:155 | No visit is saved here yet, so the next days cannot be compared. Add a visit and rate it. | No visit is saved here yet, so we cannot compare the next days. Add a visit and rate it. | passive | no
core/src/likeVisit.ts:233 | {label}: {said then}, {said now} {when}. {Apart}: {pct} alike, {pct} of the score. | {label}: {said then}. {said now} {when}. {Apart}. {pct} similar, {pct} of the score. | "apart", "alike" | no
core/src/likeVisit.ts:230 | forecast by {model ?? a low-water model} | forecast made by {model} | "by a low-water model" | no

## Facts / Info (infoWords.ts, lakeFacts.ts, obstacles.ts, access.ts, accessTags.ts)

core/src/infoWords.ts:31 | This water's facts could not be read. That is a fault, not missing data. (same idea: layers.ts:113, lakeFacts.ts:146) | We could not load the facts for this water. This is an error in the app. The data is not missing. | "fault" | no
core/src/infoWords.ts:37 | See down to | How deep you can see | label for a Secchi reading; unclear | no
core/src/infoWords.ts:41 | Water in August | August water temperature (QUESTION: is this temperature? check) | unclear | no
core/src/infoWords.ts:47 | deepest charted line | deepest line on the chart | "charted" | no
core/src/infoWords.ts:63 | a normal car is fine / you need a 4WD truck / no road for cars | any car can drive here / you need a 4-wheel-drive truck / no road for cars | "4WD" abbreviation | no
core/src/infoWords.ts:70 | rec site and BC Park | recreation site and BC Park | "rec" | no
core/src/infoWords.ts:76 | {head}: public sites only, {sources}. | {head} (public sites only, {sources}). | "Kind: text" | no
core/src/infoWords.ts:95 | Spawning seen. | Seen spawning. | grammar | no
core/src/infoWords.ts:107,109,113 | {fish}: only the lower part / {fish} cannot swim up / {fish} ({other} not modelled) | {fish} reach only the lower part / {fish} cannot swim up / {fish} (no estimate for {other}) | "modelled", label colon | no
core/src/infoWords.ts:125 | There is a dam on this {noun}. Fish may not get past it. The model does not count dams. | There is a dam on this {noun}. Fish may not get past it. Our estimate does not include dams. | "model" | no
core/src/infoWords.ts:126 | This is a model from known barriers. It is not a count of fish. | This is an estimate made from known barriers. It is not a fish count. | "model" | no
core/src/infoWords.ts:179 | Drains {area} km² | Land that drains to it: {area} km² | "drains" | no
core/src/infoWords.ts:187 | Tap a fish for its runs: dates, spawning or passing, DFO counts. | Tap a fish to see its runs. You see dates, spawning or passing, and DFO counts. | colon list | no
core/src/infoWords.ts:190 | no season given | no dates given | "season" is a regs word here | no
core/src/infoWords.ts:222 | {kind} next to private land: may be private. | {kind} is next to private land. It may be private. | "Kind: text" | no
core/src/lakeFacts.ts:174 | Deepest charted line | Deepest line on the chart | "charted" | no
core/src/lakeFacts.ts:178 | Chart lines numbered in | Depths on the chart are in | "numbered in" | no
core/src/lakeFacts.ts:188 | Opens the Facts map on this lake with the depth chart on | Opens the Facts map for this lake, with the depth chart turned on | grammar | no
core/src/obstacles.ts:50 | From provincial surveys, some decades old. Whether fish pass depends on the fish and the flow; the regulations for this water are on its own page. | From B.C. surveys. Some are decades old. Whether fish can pass depends on the fish and the flow. The rules for this water are on its own page. | semicolon, "provincial" | no
core/src/access.ts:250 | {Some} of {it} is in {names}, closed to the public. The regulations below don't give you access. | {Some} of {it} is on {names} land. That land is closed to the public. The fishing rules below do not let you go onto it. | "don't give you access" | no
core/src/access.ts:216 | an Indian reserve | an Indian reserve | leave (legal term in the regs and DFO) | skipped
core/src/layers.ts:108 | No data yet: the release carries no values for it. It turns on by itself when one does. | No data yet. It turns on by itself when data arrives. | "release carries no values" | no
core/src/layers.ts:112 | Checking what this release carries for the lakes… | Checking the lake data… | "release carries" | no
core/src/layers.ts:117 | Coloured by the day's regulations. | Colours show the rules for the chosen day. | passive | REGS
core/src/layers.ts:118 | Not stocked, or no record. Streams and wetlands draw plain: stocking is recorded for lakes only. | Not stocked, or no record. Rivers and wetlands have no colour here. Stocking is recorded for lakes only. | "draw plain" | no
core/src/layers.ts:121 | No depth lines. Streams and wetlands draw plain: depth lines are for lakes only. | No depth lines. Rivers and wetlands have no colour here. Depth lines are for lakes only. | "draw plain" | no
core/src/layers.ts:123 | Chart only, no lines drawn | Depth chart only. No depth lines. | "drawn" | no
core/src/layers.ts:142, footPickers.ts:17 | How much water, against its record for the date | How much water, compared with past years on this date | "against its record" | no
core/src/layers.ts:146, footPickers.ts:19 | At the gauges that measure it; the rivers stay plain | Shown at the gauges that measure it. Rivers have no colour. | "stay plain" | no
core/src/layers.ts:153 | Close-up photos along rivers, download for offline | Close-up photos of rivers. Download them to use with no signal. | compressed | no
core/src/layers.ts:158 | Open, closed or its own rules, on the day | Open, closed, or special rules, on the chosen day | "its own rules" unclear | REGS
core/src/layers.ts:167 | Title, not access. Off by default | Who owns the land, not who may enter. Off at first. | "Title", "by default" | no
core/src/layers.ts:171 | Falls, cascades, culverts and dams. From zoom 10 | Waterfalls, culverts and dams. Zoom in to see them. | "From zoom 10", "cascades" | no
core/src/layers.ts:173 | The stations, coloured by what they read | Gauges, coloured by their reading | "stations", "read" | no
core/src/mapKey.ts:54 | Run, not now | A run, but not now | "run" alone is unclear | no
core/src/mapKey.ts:120 | Chart reaches past the Atlas shore | The chart goes past the mapped shore | "Atlas" | no

