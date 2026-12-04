# T1343 lane C: before and after (strike what you reject)

Templates show `${...}` for the filled-in part.

| file | today | new |
|---|---|---|
| conditions.ts | ${dayName}: this gauge has a flow forecast but no water level forecast. Show Flow to see it. | ${dayName}: this gauge forecasts flow, not water level. Choose Flow to see the flow forecast. |
| conditions.ts | No gauge here reports flow today, so the gauge shown is chosen on water level. | No gauge here reports flow today. The app picked the gauge shown by its water level. |
| conditions.ts | Level only: no flow is measured here. | Water level only. No gauge here measures flow. |
| conditions.ts | (ranked on ${declared === "level" ? "water level" : "flow"}) | (compared by ${declared === "level" ? "water level" : "flow"}) |
| conditions.ts | Ranked at ${ranked}; this reading ${reading}. | The app compared the reading from ${ranked} with past years. This number is from ${reading}. |
| conditions.ts | Ranked at ${ranked}; this reading is a different one. | The app compared the reading from ${ranked} with past years. This number is from another time. |
| conditions.ts | This reading has not been ranked yet. | The app has not compared this reading with past years yet. |
| conditions.ts | Flow vs. past years, this date | Flow compared with past years on this date |
| conditions.ts | Water level vs. past years, this date | Water level compared with past years on this date |
| conditions.ts | The gauges behind this estimate | Gauges used for this estimate |
| conditions.ts | ${n} ${n === 1 ? "gauge" : "gauges"} behind this estimate | ${n} ${n === 1 ? "gauge" : "gauges"} used for this estimate |
| conditions.ts | Offline — measured line as of ${localStamp(fetchedAt)}, saved on this phone` : "Offline — measured line saved on this phone, age unknown | Offline. The line shows readings saved on this phone on ${localStamp(fetchedAt)}.` : "Offline. The line shows readings saved on this phone. The app does not know when the readings were saved. |
| conditions.ts | ← drag here to move along → | Drag to move along the chart |
| conditions.ts | Pinch to zoom, tap or drag the bar to read | Pinch to zoom. Tap or drag the bar to read values. |
| conditions.ts | Scroll to zoom, point to read a value | Scroll to zoom. Point to read a value. |
| conditions.ts | no normal range (short record) | no normal range (too few years of data) |
| conditions.ts | ${label} forecast${on ? ", drawn. Tap to hide it" : ". Tap to draw it"} | ${label} forecast${on ? ", shown. Tap to hide it" : ". Tap to show it"} |
| conditions.ts | Real-time only, no forecast drawn" : "Real-time only. Tap to hide the forecast | Real-time only, no forecast shown" : "Real-time only. Tap to hide the forecast |
| conditions.ts | Gauges behind this estimate | Gauges used for this estimate |
| conditions.ts | River flow against its normal range | River flow compared with normal |
| conditions.ts | No forecast is running for this gauge now. | There is no forecast for this gauge now. |
| conditions.ts | No gauge sits exactly here, so the reading is carried from the nearest ones. A gauge counts for more when it drains a piece of country the same size as this one, when it sits upstream, and when it has a long record. The percentage beside each is how much of the answer above came from it. | This estimate comes from nearby gauges. There is no gauge at this spot. A gauge counts more if its river is about the size of this one. A gauge also counts more if it is upstream, or if it has many years of data. The % beside each gauge shows how much of the estimate comes from that gauge. |
| conditions.ts | No gauge on this water is close enough in size to speak for it. | The app cannot show the flow here. No nearby gauge is on a river this size. |
| conditions.ts | None of the gauges that speak for this spot has a reading today that can be ranked against its record. | The app cannot show the flow here today. The nearby gauges have no reading to compare with past years. |
| conditions.ts | The only gauges within reach are on regulated water, where a reading describes a release schedule rather than rainfall. | The app cannot show the flow here. The only nearby gauges are below dams. They show dam releases, not rain. |
| conditions.ts | The gauges that can speak for this spot disagree too much to tell a low river from a high one. | The app cannot show the flow here. The nearby gauges do not agree. |
| conditions.ts | The live readings did not arrive. | The app cannot show the ${t} here now. The app could not get the live readings. |
| conditions.ts | This lake has its own gauge, read here directly; nothing is estimated for it from other water. | This lake has its own gauge. The app shows the gauge's real reading. Nothing is estimated. |
| conditions.ts | No forecast for the gauges here reaches this far ahead. | The app cannot show the ${t} for this day. The gauges here have no forecast that far ahead. |
| conditions.ts | The gauges here have a flow forecast this far ahead, but no level forecast ranked against their record. Show Flow to see it. | The app cannot show the water level for this day. The gauges here have no level forecast to compare with past years. Choose Flow to see their flow forecast. |
| conditions.ts | The gauges here have a forecast this far ahead, but no record to compare it with. | The app cannot show the ${t} for this day. The gauges here have a forecast, but no past years to compare with. |
| conditions.ts | The gauges here report water level only today, not flow. Show Level to see their reading. | The app cannot show the flow here today. The gauges here report only water level today. Choose Level to see their readings. |
| conditions.ts | The gauges here report flow only today, not water level. Show Flow to see their reading. | The app cannot show the water level here today. The gauges here report only flow today. Choose Flow to see their readings. |
| conditions.ts | No forecast is running for the gauges here now. The River Forecast Centre's models are seasonal, so out of season there is no expected change to show. | The app cannot show an expected change now. The gauges here have no forecast running. The River Forecast Centre makes forecasts only in some months. |
| conditions.ts | Reports water level only today, not flow. Show Level to see it. | Reports water level only today, not flow. Choose Level to see the reading. |
| conditions.ts | Reports flow only today, not water level. Show Flow to see it. | Reports flow only today, not water level. Choose Flow to see the reading. |
| conditions.ts | counts for ${donorShare(r)} of the estimate | ${donorShare(r)} of the estimate comes from this gauge |
| conditions.ts | Not a real-time gauge. | This gauge does not give live readings. |
| conditions.ts | Has a flow forecast this far ahead, but no level forecast ranked against its record. | This gauge has a flow forecast for this day. This gauge has no level forecast to compare with past years. |
| conditions.ts | Has a forecast this far ahead, but no record to compare it with. | This gauge has a forecast for this day. There are no past years to compare the forecast with. |
| conditions.ts | change" ? "No forecast running for this gauge now. / No forecast for this gauge that far ahead. | change" ? "There is no forecast for this gauge now. / There is no forecast for this gauge for this day. |
| conditions.ts | Reporting, but its reading cannot be ranked today. | This gauge reports today. The app cannot compare the gauge's reading with past years. |
| conditions.ts | has never reported" : "last report not known | has never reported" : "last report date unknown |
| conditions.ts | ${name} (no record to compare with) | ${name} (no past years to compare with) |
| conditions.ts | ${name} (not a real-time gauge${at ? `; ${last}` : ""}) | ${name} (no live readings${at ? `; ${last}` : ""}) |
| conditions.ts | No forecast running" : o.horizon ? (has ? "Not counted this far ahead" : "No forecast this far ahead | No forecast now" : o.horizon ? (has ? "Not used for this day" : "No forecast for this day |
| conditions.ts | When it last reported is not known. | The app does not know when this gauge last reported. |
| conditions.ts |  |  |
| conditions.ts | on this reach | on this water ("on this water, under 500 m along the river" where the route has a length) |
| conditions.ts | ${n} reaches away | ${aboutWord(alongM)} along the river ("about 7.0 km along the river"); left out where the route has no length |
| conditions.ts | it drains almost exactly the same country" : `it is ${Math.round(r.factors.share * 100)}% as informative as a gauge on this very water | Almost the same land drains to this gauge as to this spot." : `This gauge is ${Math.round(r.factors.share * 100)}% as useful as a gauge right on this water. |
| conditions.ts | it sits downstream, so it carries extra water | This gauge is downstream. The river there has more water than at this spot. |
| conditions.ts | it has only ${r.years} ${r.years === 1 ? "year" : "years"} of record, so it counts ${Math.round(r.factors.record * 100)}%`); return `Counts this much because ${bits.join("; ")}. | This gauge has only ${r.years} ${r.years === 1 ? "year" : "years"} of data. The app counts this gauge only ${Math.round(r.factors.record * 100)}% as much as a gauge with many years of data.`); return `This gauge counts this much for these reasons. ${bits.join(" ")} |
| conditions.ts | ${Math.round(r.weight * 100)} per cent of the answer | ${Math.round(r.weight * 100)}% of the estimate |
| conditions.ts | a flow forecast only, no level ranked | a flow forecast only, no level to compare |
| conditions.ts | no record to compare its forecast with | no past years to compare its forecast with |
| conditions.ts | reporting but not ranked today | reporting, but no past years to compare today |
| conditions.ts | not a real-time gauge | no live readings |
| conditions.ts | ${hereName(r, atSpot)} · ${donorShare(r)} of the answer | ${hereName(r, atSpot)} · ${donorShare(r)} of the estimate |
| conditions.ts | ${w.charAt(0).toUpperCase()}${w.slice(1)} — ${confidenceWord(e.plusMinus)}, ${horizon === 0 ? "from" : "forecast from"} ${gauges} nearby. | ${w.charAt(0).toUpperCase()}${w.slice(1)}. ${conf.charAt(0).toUpperCase()}${conf.slice(1)}. The ${horizon === 0 ? "reading" : "forecast"} comes from ${gauges} nearby. |
| conditions.ts | ${base} · this spot drains ${catchmentLabel(areaKm2)} | ${base} · ${catchmentLabel(areaKm2)} of land drains to this spot |
| conditions.ts | ${missing} of these gauges could not be placed on the map. They still count toward the answer. | The app could not show ${missing} of these gauges on the map. They still count in the estimate. |
| conditions.ts | Most of this rests on a gauge with only ${fewest} ${fewest === 1 ? "year" : "years"} of record. That is few enough that "normal for this week" is itself a rough idea, which is part of why the range above is wide. | Most of this estimate comes from a gauge with only ${fewest} ${fewest === 1 ? "year" : "years"} of data. With so few years, "normal for this week" is only a rough guess. The few years of data are one reason the range above is wide. |
| conditions.ts | This water is controlled by a dam. The reading is real, but it follows a release schedule as much as the weather — a low river here can mean the gate is shut rather than that the country is dry. | A dam controls this water. The reading is real. But dam releases change the reading as much as the weather does. A low river here can mean the dam gate is shut, not that the weather is dry. |
| conditions.ts | One of these gauges is tidal: its level rises and falls with the tide and with water backed up from downstream, not only with what this river carries. | The tide reaches one of these gauges. That gauge's level goes up and down with the tide. Water pushed back from downstream also moves that level. The level is not only from this river. |
| conditions.ts | One of these gauges sits where a lake backs up into the river: its level rises and falls with the lake as well as with what this river carries. | One of these gauges is where a lake meets the river. Its level goes up and down with the lake as well as with this river. |
| conditions.ts | measures a diversion | on a canal |
| conditions.ts | One of these gauges measures a diversion: it stands on a canal that takes water out of the river at an intake, so it reads what the canal takes, not everything the river carries. | One of these gauges is on a canal. The canal takes water out of the river. The gauge shows the water in the canal, not all of the river. |
| conditions.ts | Measured ${side} ${lakeName} — the lake smooths changes, so read it loosely. | Measured ${side} ${lakeName}. The lake makes river changes slower and smaller. Use this estimate only as a rough guide. |
| conditions.ts | Measured across a lake — the lake smooths changes, so read it loosely. | Measured across a lake. The lake makes river changes slower and smaller. Use this estimate only as a rough guide. |
| conditions.ts | These gauges expect different things. The range above is the honest answer rather than their average. | These gauges do not agree. The range above covers what all of them expect. The range is not their average. |
| conditions.ts | These gauges disagree by ${Math.round(e.spread)} points. That is a catchment doing more than one thing, and the range above is the honest answer rather than their average. | These gauges differ by ${Math.round(e.spread)} points. Different parts of this watershed are doing different things. The range above covers what all the gauges say. The range is not their average. |
| conditions.ts |  |  |
| conditions.ts | the whole year against its record | the whole year compared with past years |
| conditions.ts | This station has no envelope in this quantity, so there is no season to draw it against. / This station published no recent readings. | The app cannot show the whole year for this gauge. This gauge has no normal range for the Flow or Level you chose. / This gauge has sent no recent readings. |
| conditions.ts |  issued ${localStamp(t, zone)} |  made ${localStamp(t, zone)} |
| conditions.ts | ${run.model} run${when} · ${run.horizonDays}-day outlook${old} | ${run.model} forecast${when} · ${run.horizonDays} ${run.horizonDays === 1 ? "day" : "days"} ahead${old} |
| gaugeSide.ts | ESTIMATING FROM OTHER WATERS | ESTIMATE FROM OTHER WATERS |
| gaugeSide.ts | with no forecast running | with no forecast now |
| gaugeSide.ts | not counted this far ahead | not used for this day |
| gaugeSide.ts | not reporting or not ranked" : "not reporting | not reporting, or no past years to compare" : "not reporting |
| gaugeSide.ts | with a forecast running | with a forecast now |
| gaugeSide.ts | counted this far ahead | used for this day |
| gaugeSide.ts | ranked" : "reporting | with past years to compare" : "reporting |
| gaugeSide.ts | ${donor} estimating from ${donor === 1 ? "another water" : "other waters"} | ${donor} on ${donor === 1 ? "another water" : "other waters"}, used for the estimate |
| gaugeSide.ts | There is no gauge on this water, so no conditions were recorded. The nearest gauges are on much bigger rivers, so their numbers would be wrong here. | The app cannot show conditions for this water. This water has no gauge. The nearest gauges are on much bigger rivers. |
| gaugePage.ts | This gauge is not matched to a water we cover. | The app does not link this gauge to any water. |
| gaugePage.ts | This gauge's details could not be read. | This gauge's details could not be loaded. |
| gaugePage.ts | Waters this gauge serves | Waters that use this gauge |
| gaugePage.ts | This gauge is tidal: its level rises and falls with the tide and with water backed up from downstream, not only with what this river carries. | tidal: TIDAL_NOTE |
| gaugePage.ts | This gauge sits where a lake backs up into the river: its level rises and falls with the lake as well as with what this river carries. | backwater: BACKWATER_NOTE |
| gaugePage.ts | This gauge measures a diversion: it stands on a canal that takes water out of the river at an intake, so it reads what the canal takes, not everything the river carries. | diversion: DIVERSION_NOTE |
| gaugePage.ts | The live feed has no report from this gauge. | There is no live reading from this gauge. |
| standing.ts | There is a reading here, but no record to compare it against. | There is a reading, but no past years to compare it with. |
| standing.ts | ${standingShort(percentile, band)} for the date | ${standingShort(percentile, band)} for this date |
| change.ts | more than 100× today's flow | more than 100 times today's flow |
| change.ts | ELF is a low-water model: it carries the river's recent fall forward and has no rain or snowmelt in it, so it cannot see a rise coming. | ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt. |
| change.ts | forecast flow against today's, from | forecast flow compared with today's, from |
| change.ts | Each gauge's forecast is read day by day for its largest rise or fall over the next ${CHANGE_POLICY.days} days, against its own forecast for today. The figure for this spot combines them the way every estimate here does, so the gauges behind it may peak on different days. | For each gauge, the app finds the biggest rise or fall in the next ${CHANGE_POLICY.days} days. The app compares each day with that gauge's forecast for today. The number for this spot combines the gauges, like every estimate here. The gauges may peak on different days. |
| change.ts |  |  |
| change.ts | ${what} — ${confidence}, forecast from ${gauges} nearby. | ${what}. ${confidence.charAt(0).toUpperCase()}${confidence.slice(1)}. The forecast comes from ${gauges} nearby. |
| basinDays.ts | Flow vs. past years, by day | Flow compared with past years, by day |
| basinDays.ts | Water level vs. past years, by day | Water level compared with past years, by day |
| basinDays.ts | — no gauge in this watershed reads that day | — no gauge in this watershed has a reading for that day |
| basinDays.ts |  |  |
