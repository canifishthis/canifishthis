# T1343 lane C, rows continued

| file | today | new |
|---|---|---|
| basinDays.ts | ${name}: no gauge feed to read | ${name}: no live gauge data |
| basinDays.ts | only gauges with too short a record forecast this day | only gauges with too few years of data forecast this day |
| basinDays.ts | Pale days: ${FORECAST_PALE_WORD} | Pale days are ${FORECAST_PALE_WORD} |
| trace.ts | How this spot reaches the gauge | How this spot connects to the gauge |
| trace.ts | this reach | here (the label of this spot's magnitude row, beside "at the gauge") |
| trace.ts | on the reach | on this water ("on this water, under 500 m away" where the distance is known) |
| trace.ts | at the top of this reach | under 500 m upstream (the distance itself) |
| trace.ts | at the foot of this reach | under 500 m downstream (the distance itself) |
| trace.ts | 1 reach / 3 reaches (the panel's kicker) | the distance: ABOUT 11 KM, 12.3 KM; nothing where none is known |
| trace.ts | No station drains enough of this water to speak for it. One that did not would still give you a number, and the number would be wrong. | The app cannot show the flow here. No gauge measures enough of this water. Any other gauge would give a wrong number. |
| trace.ts | The gauge sits on this reach. | The gauge is on this water, ${d} away. ("The gauge is on this water." with no distance) |
| trace.ts | ${said} is just upstream, ${on}: water here has already passed it. | ${said} is just upstream, ${on}. Water at this spot has already flowed past the gauge. |
| trace.ts | ${said} is ${d} upstream, ${on}: water here has already passed it. | ${said} is ${d} upstream, ${on}. Water at this spot has already flowed past the gauge. |
| trace.ts | This reach drains through ${said}. | Water from here flows past ${said}. |
| routeMap.ts | scaled by drainage (${r.apart}) | The app adjusts the gauge's number for river size (${r.apart}). |
| routeMap.ts | ${where}, which joins this water ${at}${far}; ${scaled}. | ${where}. The gauge's river joins this water ${at}${far}. ${scaled} |
| routeMap.ts | ${where}, ${aboutKm(along)} ${way} on this water's line; ${scaled}. | ${where}, ${aboutKm(along)} ${way} on this water's line. ${scaled} |
| routeMap.ts | ${where}, ${n} reaches ${way} on this water's line; ${scaled}. | ${where}, ${way} on this water's line (the gauge is ${aboutKm(km)} away). ${scaled} (no count; the straight line where known, else no distance) |
| routeMap.ts | ${where}, on this reach; ${scaled}. | ${where}. The gauge is on this water, ${aboutKm(along)} ${way}. ${scaled} (else ", ${aboutKm(km)} away", else no distance) |
| routeMap.ts |  |  |
| conditions.ts (chart key) | median | middle level |
| conditions.ts (chart readout) | 2026-10-20 at 14:00 PDT · 4.12 m³/s · median 10.6 | 2026-10-20 at 14:00 PDT · 4.12 m³/s · middle level 10.6 |
| layers.ts | How much water, against its record for the date | How much water, compared with past years on this date |
| layers.ts | How high the water stands, from level gauges only | How high the water is. Level gauges only. |
| layers.ts | At the gauges that measure it; the rivers stay plain | Shown at the gauges that measure it. Rivers have no colour. |
| layers.ts | Close-up photos along rivers, download for offline | Close-up photos of rivers. Download them to use offline. |
| layers.ts | Title, not access. Off by default | Who owns the land, not who may enter. Off at first. |
| layers.ts | Falls, cascades, culverts and dams. From zoom 10 | Waterfalls, cascades, culverts and dams. Zoom in to see them. |
| layers.ts | The stations, coloured by what they read | Gauges, coloured by their reading |
| layers.ts | No data yet: the release carries no values for it. It turns on by itself when one does. | No data yet. This layer turns on by itself when data arrives. |
| layers.ts | Checking what this release carries for the lakes… | Checking the lake data… |
| layers.ts | The lake data in this release could not be read, so this is off. That is a fault, not missing data. | This layer is off. The app could not load the lake data. This is an error in the app. The data is not missing. |
| layers.ts | Not stocked, or no record. Streams and wetlands draw plain: stocking is recorded for lakes only. | Not stocked, or no record. Streams and wetlands have no colour here. Stocking is recorded for lakes only. |
| layers.ts | No depth lines. Streams and wetlands draw plain: depth lines are for lakes only. | No depth lines. Streams and wetlands have no colour here. Depth lines are for lakes only. |
| layers.ts | Chart only, no lines drawn | Depth chart only. No depth lines. |
| footPickers.ts | Flow: how much water, against its record for the date | Flow: how much water, compared with past years on this date |
| footPickers.ts | Level: how high the water stands, from level gauges only | Level: how high the water is. Level gauges only. |
| routeMap.ts | reporting, not ranked | reporting, no past years to compare |
| routeMap.ts | not a real-time gauge | no live readings |
| routeMap.ts | no record to compare with | no past years to compare with |
| routeMap.ts | Chart 08MH016, Name, counts for 35% of the estimate | Chart 08MH016, Name, 35% of the estimate |
| conditions.ts | Offline test scenario (tools/testbed gauge-offline.mjs) | follows the new Offline line |

Review pass (T1343 review, 2026-12-04): rows the lanes' lists did not hold. "today" is the text before the review.

| file | today | new |
|---|---|---|
| conditions.ts, change.ts | ${W}. Fairly confident. The reading comes from 2 gauges nearby. (also "Roughly.", "Very roughly.") | ${W}. The app is fairly sure of the estimate. The estimate comes from 2 nearby gauges. (also "The estimate is rough.", "The estimate is very rough."; "forecast" on a day ahead and under Change) |
| conditions.ts | WHY: "We cannot show the flow here. …" under Flow and Level alike | the same sentences name the quantity asked: "The app cannot show the water level here. …" under Level |
| conditions.ts | upstream · the land that drains to it covers 120 km² · 2.4× apart · 2 stretches away | upstream · 120 km² of land drains to this gauge · 2.4 times different in size · about 7.0 km along the river (no count; nothing where the route has no length) |
| conditions.ts | 155× apart (sizeApart, in the donor facts, the row's name and the route line) | 155 times different in size |
| gaugePage.ts | One of these gauges is near the sea. … / One of these gauges is where a lake meets the river. … / One of these gauges is on a canal. … (the water card's notes, on a page about ONE gauge) | The tide reaches this gauge. The level here goes up and down with the tide. Water pushed back from downstream also moves the level. The level is not only from this river. / This gauge is where a lake meets the river. The level here goes up and down with the lake, as well as with this river. / This gauge is on a canal. The canal takes water out of the river. The gauge shows the water in the canal, not all of the river. |
| change.ts | "${MARK}": forecast by ELF alone, which does not use rain and cannot predict a rise. | "${MARK}": only ELF made this forecast. ELF does not use rain. ELF cannot predict a rise. |
| routeMap.ts | ${where}, ${km} away: no mapped river joins it to this water. We use it because the land is similar. The number is ${scaled}. | ${where}, ${km} away. No mapped river joins this gauge to this water. The app uses this gauge because its land is similar. The app adjusts the gauge's number for river size (${apart}). |
| alerts.ts | This gauge has no flow or level record in this release, so no alert can be set on it. | You cannot set an alert on this gauge. The app has no past flow or level data for this gauge. |
| updates.ts | the data release | the regulations, map and salmon data (the source's title says "Regulations, map and salmon data") |
| spotVisits.ts | Most like your ${stars} visit on ${date} (${score}% alike) | Most like your ${stars} visit on ${date} (${score}% similar) |
| basinDays.ts | ${name} watershed, by day | ${name} watershed, compared with past years, by day |

## Questions
- standing.ts "N days in 10", "N in 10 days higher", "almost every day on record", "9+ in 10": left as is. These phrases are pinned in about 30 files of other lanes (alerts, spots, ui-native). Proposed: "lower than N of every 10 past days". Changing it needs one owner yes and one sweep.
- "median" (chart key and readout): owner 2026-12-04 "A: the middle level"; done. "10th-90th" band: left.
- "Not reporting: Liard River (last 14 Oct)" in silentLine: left. A "Kind: text" label, but short and clear.
- "120 km² of land drains to this gauge" (donor facts and estimate range; the review shortened "the land that drains to it covers"): is "watershed" a better plain word? The disagree note now says "watershed".
- "reach" became "stretch", then "river segment"; owner 2026-12-04: "could it use distance instead?" Now the distance in km or m where known, "on this water" where the gauge is on the spot's own reach, and no counts.
- "Show Flow / Show Level" became "Choose Flow / Choose Level" (works for tap and click).
- "Real-time only" (forecast-off key entry) and "watershed group" (basinDays noGroup): left.
- "× apart" (sizeApart): this list said it became "N times different in size", but the lane did not change the code. The review pass changed it ("2.4 times different in size"); "N times the size" would be wrong when the gauge is smaller.
- The website page tools/seo/gauges.ts still says "Waters this gauge serves" (its own file, not mine). The app now says "Waters that use this gauge" (most listed waters only borrow the gauge for an estimate).
- The "x" in "3x today's flow" (change.ts) left; only "100x" became "100 times".
- Estimate lines (conditions, change) now read "Lower than 8 days in 10 at this time of year. We are fairly sure of the estimate. The estimate comes from 2 nearby gauges." (was joined with a dash; "Fairly confident." alone said nothing in the review).
