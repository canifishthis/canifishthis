# T2151 — A river is drawn in its own water temperature

Status: IN PROGRESS — built and seen right on the Mac, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2151 | A river is drawn in its own water temperature | IN PROGRESS | in its pull request | the merge, after T2149 |

Release: this release
Affects: both apps

Source: owner 2026-12-29, on 1.1.0 rc.3: "Also make sure in rc4 that we have the colors for temperature in conditions too. (Only temperate
for that river) Shows up as line colors. Feeds worker can help with this. It is just hard to read otherwise with other streams should be grey"

## Owner
- [x] 2026-12-29 — the colours, from three options in the real app (`/mnt/project-files/temperature-lines/options.png`, in the project's files):
  "C: 6 steps, weather map colours". The reply beside the pictures said that a pick also approves the key's new words, "No water temperature here".

## What it does
- Conditions, Temp: a river wears the colour of the nearest gauge on the same river that measures it now. Every other stream, and every lake, is grey.
- "The same river" is the release's `flow-own` (Python's one rule; a named lake ends it). "Nearest" is by size of catchment, and a stretch with
  over 10 times more or less catchment than the gauge stays grey: a river's first brooks are not the river.
- "The nearest" is looked for among every gauge of the river, not only the dozen a stretch's own list holds (2027-01-01, below).
- When the nearest gauge has no reading, another one on the same river speaks only if it stands within 50 km of it; else the water is grey.
- Six steps: under 5, 5 to 10, 10 to 15, 15 to 18, 18 to 20, 20 °C and over. The last two edges are the publisher's (`TEMP_BANDS`).
- The gauge's dot, the river and the key are one colour. The colours are no status's: until now cool and critical wore open and closed.
- Satellite has its own shades: the drawn map's purple is as dark as a forest there.
- The feeds worker already sends the temperatures: nothing changed there, and no data build is needed.

## Numbers (staging, 2026-12-29)
297 gauges send a temperature, all under 10 °C; 268 of them colour their own river, 4,891 stretches. The 50 km limit leaves 306 stretches grey that
another gauge would have spoken for from up to 265 km away; the 10 times leaves 180.

## The old colour that stayed (Mac, 2026-12-29 and 30, Android and iPhone)
- Rivers kept the last look's colour under Temp until the map was moved. After a look is written to the layers, labels (feature-state) that land leave
  the river lines they are on in the colours of the look before; rivers with no label were right. Mapbox 11.33.0 and 11.34.1 both do it.
- The cure: once labels have landed under Temp, its colours are written again (`native/mapbox/lookWait.ts`), at most once a second. The experiment a4d907321,
  with no such limit: Android 10 of 10 right, wrong again (2 of 2) with the writing switched off; iPhone simulator 9 of 9; no flicker while moving the map.
- Kept from two earlier repairs, which cured part of it: Temp asks for no other standings than those of the map before, its temperatures are read soon after
  Conditions opens, and labels wait at most two seconds while Temp's colours are taken in, so they land in one burst.
- The finished version (at most once a second; a tapped river counts too), 48b9a75d5 and 37cd8e7b5 on the Mac, 2026-12-30: no wrong colour in any try on the Android
  emulator and the iPhone simulator, nor in over 30 seconds of moving the map.

## The Fraser's blue stretch (owner 2027-01-01, with a screenshot: "the current rc temps cause weirdness. One section on fraser here for warmer ?!")
- From Herrling Island to the Harrison the Fraser wore Hope's 5.2 °C (blue) between two gauges at 4.0 (purple). A stretch's list is its flow panel's, cut
  to a dozen gauges: there it lacks Hunter Creek's, the nearest with a temperature. His pick on the card: "Yes, in 1.1.0".
- The cure (`wholeRivers`, temperature.ts): gauges that any one stretch has on its own water stand on one river, and each stretch looks at all of its river's.
- Staging's readings of that morning, r-320ad7c78d1a: 41 of 8,009 stretches change colour. 11 on the Fraser and 5 Peace side channels go from blue to
  purple, 24 grey ones get a colour (14 on the Shuswap below Sugar Lake), one Skeena side channel turns grey. Of 413 stretches between two gauges of
  their river, 3 wore a third gauge's colour; now none.
- Not cured: the Fraser's gauge at Harrison Mills (08MF073) itself swings between 2 and 8 °C within days. Not seen on a phone.

## Not verified
- Rivers above 10 °C, a real phone, dark map and satellite with this cure, and new gauge readings that come in while Temp is open.
- 29 gauges measure a temperature but colour no line: most stand in a lake, three on a river (Stellako at Glenannan, the Fraser's North Arm at
  Vancouver, the Elk at Elko Dam). Their dot shows the degrees on grey water.
- While the readings are being fetched, or cannot be, every river is grey and the key says the same "No water temperature here".
- The web app was looked at (light, dark, colour-blind, satellite; 320, 390 and 1280 wide). Warm colours were seen with made-up readings.
