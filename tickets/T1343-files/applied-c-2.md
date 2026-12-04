# T1343 lane C, rows continued

| file | today | new |
|---|---|---|
| basinDays.ts | ${name}: no gauge feed to read | ${name}: no live gauge data |
| basinDays.ts | only gauges with too short a record forecast this day | only gauges with too few years of data forecast this day |
| basinDays.ts | Pale days: ${FORECAST_PALE_WORD} | Pale days mean: ${FORECAST_PALE_WORD} |
| trace.ts | How this spot reaches the gauge | How this spot connects to the gauge |
| trace.ts | this reach | this stretch |
| trace.ts | on the reach | on this stretch |
| trace.ts | at the top of this reach | at the upper end of this stretch |
| trace.ts | at the foot of this reach | at the lower end of this stretch |
| trace.ts | reach", "reaches | stretch", "stretches |
| trace.ts | No station drains enough of this water to speak for it. One that did not would still give you a number, and the number would be wrong. | No gauge covers enough of this water to be used. A gauge that does not would still give a number, but the number would be wrong. |
| trace.ts | The gauge sits on this reach. | The gauge is on this stretch. |
| trace.ts | ${said} is just upstream, ${on}: water here has already passed it. | ${said} is just upstream, ${on}. Water at this spot has already flowed past it. |
| trace.ts | ${said} is ${d} upstream, ${on}: water here has already passed it. | ${said} is ${d} upstream, ${on}. Water at this spot has already flowed past it. |
| trace.ts | This reach drains through ${said}. | Water from this stretch flows past ${said}. |
| routeMap.ts | scaled by drainage (${r.apart}) | adjusted for river size (${r.apart}) |
| routeMap.ts | ${where}, which joins this water ${at}${far}; ${scaled}. | ${where}. It joins this water ${at}${far}. The number is ${scaled}. |
| routeMap.ts | ${where}, ${aboutKm(along)} ${way} on this water's line; ${scaled}. | ${where}, ${aboutKm(along)} ${way} on this water's line. The number is ${scaled}. |
| routeMap.ts | reach" : "reaches"} ${way} on this water's line; ${scaled}. | stretch" : "stretches"} ${way} on this water's line. The number is ${scaled}. |
| routeMap.ts | ${where}, on this reach; ${scaled}. | ${where}, on this stretch. The number is ${scaled}. |
| routeMap.ts |  |  |
| layers.ts | How much water, against its record for the date | How much water, compared with past years on this date |
| layers.ts | How high the water stands, from level gauges only | How high the water is. Level gauges only. |
| layers.ts | At the gauges that measure it; the rivers stay plain | Shown at the gauges that measure it. Rivers have no colour. |
| layers.ts | Close-up photos along rivers, download for offline | Close-up photos of rivers. Download them to use with no signal. |
| layers.ts | Title, not access. Off by default | Who owns the land, not who may enter. Off at first. |
| layers.ts | Falls, cascades, culverts and dams. From zoom 10 | Waterfalls, culverts and dams. Zoom in to see them. |
| layers.ts | The stations, coloured by what they read | Gauges, coloured by their reading |
| layers.ts | No data yet: the release carries no values for it. It turns on by itself when one does. | No data yet. It turns on by itself when data arrives. |
| layers.ts | Checking what this release carries for the lakes… | Checking the lake data… |
| layers.ts | The lake data in this release could not be read, so this is off. That is a fault, not missing data. | We could not load the lake data, so this is off. This is an error in the app. The data is not missing. |
| layers.ts | Not stocked, or no record. Streams and wetlands draw plain: stocking is recorded for lakes only. | Not stocked, or no record. Rivers and wetlands have no colour here. Stocking is recorded for lakes only. |
| layers.ts | No depth lines. Streams and wetlands draw plain: depth lines are for lakes only. | No depth lines. Rivers and wetlands have no colour here. Depth lines are for lakes only. |
| layers.ts | Chart only, no lines drawn | Depth chart only. No depth lines. |
| footPickers.ts | Flow: how much water, against its record for the date | Flow: how much water, compared with past years on this date |
| footPickers.ts | Level: how high the water stands, from level gauges only | Level: how high the water is. Level gauges only. || routeMap.ts | reporting, not ranked | reporting, no past years to compare |
| routeMap.ts | not a real-time gauge | no live readings |
| routeMap.ts | no record to compare with | no past years to compare with |
| routeMap.ts | Chart 08MH016, Name, counts for 35% of the estimate | Chart 08MH016, Name, gives 35% of the estimate |
| conditions.ts | Offline test scenario (tools/testbed gauge-offline.mjs) | follows the new No signal line |

## Questions
- standing.ts "N days in 10", "N in 10 days higher", "almost every day on record", "9+ in 10": left as is. These phrases are pinned in about 30 files of other lanes (alerts, spots, ui-native). Proposed: "lower than N of every 10 past days". Changing it needs one owner yes and one sweep.
- "median" (chart key and readout) and "10th-90th" band: left. "normal" is easier but less exact.
- "Not reporting: Liard River (last 14 Oct)" in silentLine: left. A "Kind: text" label, but short and clear.
- "the land that drains to it covers 120 km2" (donor facts and estimate range): is "river basin" or "watershed" a better plain word than "the land that drains to"? Applied the audit's wording.
- "reach" became "stretch" in trace, route map and donor facts. "stretch" is also the app's word for a joined set of regulations; say if that clashes.
- "Show Flow / Show Level" became "Choose Flow / Choose Level" (works for tap and click).
- "Real-time only" (forecast-off key entry) and "watershed group" (basinDays noGroup): left.
- "x apart" (sizeApart) became "N times different in size"; "N times the size" would be wrong when the gauge is smaller.
- The website page tools/seo/gauges.ts still says "Waters this gauge serves" (its own file, not mine). The app now says "Waters this gauge measures".
- The "x" in "3x today's flow" (change.ts) left; only "100x" became "100 times".
- Estimate lines (conditions, change) now read "Lower than 8 days in 10 at this time of year. Fairly confident. The reading comes from 2 gauges nearby." (was joined with a dash).
