# T1343 lane C: before and after (strike what you reject)

Templates show `${...}` for the filled-in part.

| file | today | new |
|---|---|---|
| conditions.ts | ${dayName}: this gauge has a flow forecast but no water level forecast. Show Flow to see it. | ${dayName}: this gauge forecasts flow, not water level. Choose Flow to see it. |
| conditions.ts | No gauge here reports flow today, so the gauge shown is chosen on water level. | No gauge here reports flow today. We chose the gauge by water level. |
| conditions.ts | Level only: no flow is measured here. | Water level only. No flow is measured here. |
| conditions.ts | (ranked on ${declared === "level" ? "water level" : "flow"}) | (compared by ${declared === "level" ? "water level" : "flow"}) |
| conditions.ts | Ranked at ${ranked}; this reading ${reading}. | Compared at ${ranked}. This reading ${reading}. |
| conditions.ts | Ranked at ${ranked}; this reading is a different one. | Compared at ${ranked}. This is a different reading. |
| conditions.ts | This reading has not been ranked yet. | We have not compared this reading with past years yet. |
| conditions.ts | Flow vs. past years, this date | Flow compared with past years on this date |
| conditions.ts | Water level vs. past years, this date | Water level compared with past years on this date |
| conditions.ts | The gauges behind this estimate | Gauges used for this estimate |
| conditions.ts | ${n} ${n === 1 ? "gauge" : "gauges"} behind this estimate | ${n} ${n === 1 ? "gauge" : "gauges"} used for this estimate |
| conditions.ts | Offline — measured line as of ${localStamp(fetchedAt)}, saved on this phone` : "Offline — measured line saved on this phone, age unknown | No signal. This line was saved on this phone at ${localStamp(fetchedAt)}.` : "No signal. This line was saved on this phone. We do not know how old it is. |
| conditions.ts | ← drag here to move along → | Drag to move along the chart |
| conditions.ts | Pinch to zoom, tap or drag the bar to read | Pinch to zoom. Tap or drag the bar to read values. |
| conditions.ts | Scroll to zoom, point to read a value | Scroll to zoom. Point to read a value. |
| conditions.ts | no normal range (short record) | no normal range: too few years of data |
| conditions.ts | ${label} forecast${on ? ", drawn. Tap to hide it" : ". Tap to draw it"} | ${label} forecast${on ? ", shown. Tap to hide it" : ". Tap to show it"} |
| conditions.ts | Real-time only, no forecast drawn" : "Real-time only. Tap to hide the forecast | Real-time only, no forecast shown" : "Real-time only. Tap to hide the forecast |
| conditions.ts | Gauges behind this estimate | Gauges used for this estimate |
| conditions.ts | River flow against its normal range | River flow compared with normal |
| conditions.ts | No forecast is running for this gauge now. | There is no forecast for this gauge now. |
| conditions.ts | No gauge sits exactly here, so the reading is carried from the nearest ones. A gauge counts for more when it drains a piece of country the same size as this one, when it sits upstream, and when it has a long record. The percentage beside each is how much of the answer above came from it. | There is no gauge at this spot. The estimate uses nearby gauges. A gauge counts more if its river is about the same size, if it is upstream, and if it has many years of data. The % beside each gauge shows how much of the estimate comes from it. |
| conditions.ts | No gauge on this water is close enough in size to speak for it. | We cannot show the flow here. No nearby gauge is on a river this size. |
| conditions.ts | None of the gauges that speak for this spot has a reading today that can be ranked against its record. | We cannot show the flow here today. The nearby gauges have no reading to compare with past years. |
| conditions.ts | The only gauges within reach are on regulated water, where a reading describes a release schedule rather than rainfall. | We cannot show the flow here. The only nearby gauges are below dams. They show dam releases, not rain. |
| conditions.ts | The gauges that can speak for this spot disagree too much to tell a low river from a high one. | We cannot show the flow here. The nearby gauges do not agree. |
| conditions.ts | The live readings did not arrive. | We could not get the live readings. |
| conditions.ts | This lake has its own gauge, read here directly; nothing is estimated for it from other water. | This lake has its own gauge. We show its real reading. Nothing is estimated. |
| conditions.ts | No forecast for the gauges here reaches this far ahead. | The gauges here have no forecast for this day. |
| conditions.ts | The gauges here have a flow forecast this far ahead, but no level forecast ranked against their record. Show Flow to see it. | These gauges forecast flow for this day. They have no level forecast we can compare with past years. Choose Flow to see it. |
| conditions.ts | The gauges here have a forecast this far ahead, but no record to compare it with. | These gauges have a forecast for this day, but no past years to compare it with. |
| conditions.ts | The gauges here report water level only today, not flow. Show Level to see their reading. | These gauges measure water level today, not flow. Choose Level to see it. |
| conditions.ts | The gauges here report flow only today, not water level. Show Flow to see their reading. | These gauges measure flow today, not water level. Choose Flow to see it. |
| conditions.ts | No forecast is running for the gauges here now. The River Forecast Centre's models are seasonal, so out of season there is no expected change to show. | There is no forecast for these gauges now. The River Forecast Centre only makes forecasts in some months. So there is no expected change to show. |
| conditions.ts | Reports water level only today, not flow. Show Level to see it. | Reports water level only today, not flow. Choose Level to see it. |
| conditions.ts | Reports flow only today, not water level. Show Flow to see it. | Reports flow only today, not water level. Choose Flow to see it. |
| conditions.ts | counts for ${donorShare(r)} of the estimate | gives ${donorShare(r)} of the estimate |
| conditions.ts | Not a real-time gauge. | This gauge does not give live readings. |
| conditions.ts | Has a flow forecast this far ahead, but no level forecast ranked against its record. | It forecasts flow for this day, but not level that we can compare with past years. |
| conditions.ts | Has a forecast this far ahead, but no record to compare it with. | It has a forecast for this day, but no past years to compare it with. |
| conditions.ts | change" ? "No forecast running for this gauge now. / No forecast for this gauge that far ahead. | change" ? "There is no forecast for this gauge now. / There is no forecast for this gauge for this day. |
| conditions.ts | Reporting, but its reading cannot be ranked today. | It reports, but we cannot compare today's reading with past years. |
| conditions.ts | has never reported" : "last report not known | has never reported" : "last report date unknown |
| conditions.ts | ${name} (no record to compare with) | ${name} (no past years to compare with) |
| conditions.ts | ${name} (not a real-time gauge${at ? `; ${last}` : ""}) | ${name} (no live readings${at ? `; ${last}` : ""}) |
| conditions.ts | No forecast running" : o.horizon ? (has ? "Not counted this far ahead" : "No forecast this far ahead | No forecast now" : o.horizon ? (has ? "Not used for this day" : "No forecast for this day |
| conditions.ts | When it last reported is not known. | We do not know when it last reported. |
| conditions.ts |  |  |
| conditions.ts | on this reach | on this stretch |
| conditions.ts | reach" : "reaches | stretch" : "stretches |
| conditions.ts | it drains almost exactly the same country" : `it is ${Math.round(r.factors.share * 100)}% as informative as a gauge on this very water | it is on a river almost the same size as this one" : `it is about ${Math.round(r.factors.share * 100)}% as useful as a gauge right on this water |
| conditions.ts | it sits downstream, so it carries extra water | it is downstream, so it has more water than this spot |
| conditions.ts | it has only ${r.years} ${r.years === 1 ? "year" : "years"} of record, so it counts ${Math.round(r.factors.record * 100)}%`); return `Counts this much because ${bits.join("; ")}. | it has only ${r.years} ${r.years === 1 ? "year" : "years"} of data, so it counts for ${Math.round(r.factors.record * 100)}%`); return `It counts this much because ${bits.join("; ")}. |
| conditions.ts | ${Math.round(r.weight * 100)} per cent of the answer | ${Math.round(r.weight * 100)}% of the estimate |
| conditions.ts | a flow forecast only, no level ranked | a flow forecast only, no level to compare |
| conditions.ts | no record to compare its forecast with | no past years to compare its forecast with |
| conditions.ts | reporting but not ranked today | reporting, but we cannot compare it with past years today |
| conditions.ts | not a real-time gauge | no live readings |
| conditions.ts | ${hereName(r, atSpot)} · ${donorShare(r)} of the answer | ${hereName(r, atSpot)} · ${donorShare(r)} of the estimate |
| conditions.ts | ${w.charAt(0).toUpperCase()}${w.slice(1)} — ${confidenceWord(e.plusMinus)}, ${horizon === 0 ? "from" : "forecast from"} ${gauges} nearby. | ${w.charAt(0).toUpperCase()}${w.slice(1)}. ${conf.charAt(0).toUpperCase()}${conf.slice(1)}. The ${horizon === 0 ? "reading" : "forecast"} comes from ${gauges} nearby. |
| conditions.ts | ${base} · this spot drains ${catchmentLabel(areaKm2)} | ${base} · the land that drains to this spot covers ${catchmentLabel(areaKm2)} |
| conditions.ts | ${missing} of these gauges could not be placed on the map. They still count toward the answer. | We could not show ${missing} of these gauges on the map. They still count in the estimate. |
| conditions.ts | Most of this rests on a gauge with only ${fewest} ${fewest === 1 ? "year" : "years"} of record. That is few enough that "normal for this week" is itself a rough idea, which is part of why the range above is wide. | Most of this comes from a gauge with only ${fewest} ${fewest === 1 ? "year" : "years"} of data. With so few years, "normal for this week" is only a rough guess. This is one reason the range above is wide. |
| conditions.ts | This water is controlled by a dam. The reading is real, but it follows a release schedule as much as the weather — a low river here can mean the gate is shut rather than that the country is dry. | A dam controls this water. The reading is real. But dam releases change the reading as much as the weather does. A low river here can mean the dam gate is shut, not that the weather is dry. |
| conditions.ts | One of these gauges is tidal: its level rises and falls with the tide and with water backed up from downstream, not only with what this river carries. | One of these gauges is near the sea. Its level goes up and down with the tide, and with water pushed back from downstream. So it does not only show this river. |
| conditions.ts | One of these gauges sits where a lake backs up into the river: its level rises and falls with the lake as well as with what this river carries. | One of these gauges is where a lake meets the river. Its level goes up and down with the lake as well as with this river. |
| conditions.ts | measures a diversion | on a canal |
| conditions.ts | One of these gauges measures a diversion: it stands on a canal that takes water out of the river at an intake, so it reads what the canal takes, not everything the river carries. | One of these gauges is on a canal. The canal takes water out of the river. The gauge shows the water in the canal, not all of the river. |
| conditions.ts | Measured ${side} ${lakeName} — the lake smooths changes, so read it loosely. | Measured ${side} ${lakeName}. A lake changes slowly, so treat this number as rough. |
| conditions.ts | Measured across a lake — the lake smooths changes, so read it loosely. | Measured across a lake. A lake changes slowly, so treat this number as rough. |
| conditions.ts | These gauges expect different things. The range above is the honest answer rather than their average. | These gauges do not agree. The range above shows this. It is not an average. |
| conditions.ts | These gauges disagree by ${Math.round(e.spread)} points. That is a catchment doing more than one thing, and the range above is the honest answer rather than their average. | These gauges differ by ${Math.round(e.spread)} points. Different parts of this river basin act differently. The range above shows this. It is not an average. |
| conditions.ts |  |  |
| conditions.ts | the whole year against its record | the whole year compared with past years |
| conditions.ts | This station has no envelope in this quantity, so there is no season to draw it against. / This station published no recent readings. | We have no normal range for this gauge, so we cannot show the year here. / This gauge has sent no recent readings. |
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
| gaugeSide.ts | There is no gauge on this water, so no conditions were recorded. The nearest gauges are on much bigger rivers, so their numbers would be wrong here. | This water has no gauge, so we have no conditions. The nearest gauges are on much bigger rivers. Their numbers would not fit here. |
| gaugePage.ts | This gauge is not matched to a water we cover. | We do not link this gauge to any water in the app. |
| gaugePage.ts | This gauge's details could not be read. | This gauge's details could not be loaded. |
| gaugePage.ts | Waters this gauge serves | Waters this gauge measures |
| gaugePage.ts | This gauge is tidal: its level rises and falls with the tide and with water backed up from downstream, not only with what this river carries. | tidal: TIDAL_NOTE |
| gaugePage.ts | This gauge sits where a lake backs up into the river: its level rises and falls with the lake as well as with what this river carries. | backwater: BACKWATER_NOTE |
| gaugePage.ts | This gauge measures a diversion: it stands on a canal that takes water out of the river at an intake, so it reads what the canal takes, not everything the river carries. | diversion: DIVERSION_NOTE |
| gaugePage.ts | The live feed has no report from this gauge. | There is no live reading from this gauge. |
| standing.ts | There is a reading here, but no record to compare it against. | There is a reading, but no past years to compare it with. |
| standing.ts | ${standingShort(percentile, band)} for the date | ${standingShort(percentile, band)} for this date |
| change.ts | more than 100× today's flow | more than 100 times today's flow |
| change.ts | ELF is a low-water model: it carries the river's recent fall forward and has no rain or snowmelt in it, so it cannot see a rise coming. | ELF is a low-water model. It continues the river's recent fall. It does not use rain or snow melt, so it cannot predict a rise. |
| change.ts | forecast flow against today's, from | forecast flow compared with today's, from |
| change.ts | Each gauge's forecast is read day by day for its largest rise or fall over the next ${CHANGE_POLICY.days} days, against its own forecast for today. The figure for this spot combines them the way every estimate here does, so the gauges behind it may peak on different days. | For each gauge we find the biggest rise or fall in the next ${CHANGE_POLICY.days} days, compared with its own forecast for today. The number for this spot joins them, like every estimate here. So the gauges may peak on different days. |
| change.ts |  |  |
| change.ts | ${what} — ${confidence}, forecast from ${gauges} nearby. | ${what}. ${confidence.charAt(0).toUpperCase()}${confidence.slice(1)}. The forecast comes from ${gauges} nearby. |
| basinDays.ts | Flow vs. past years, by day | Flow compared with past years, by day |
| basinDays.ts | Water level vs. past years, by day | Water level compared with past years, by day |
| basinDays.ts | — no gauge in this watershed reads that day | – no gauge in this watershed has a reading for that day |
| basinDays.ts |  |  |
