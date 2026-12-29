# T2149 — Switching tabs on the phone's map is slow, because it recolours

Status: IN PROGRESS — built, in its pull request; the Mac times it on a phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2149 | Switching tabs on the phone's map is slow, because it recolours | IN PROGRESS | in its pull request | Mac: time the tab switch before and after on Android |

Release: this release
Affects: both apps

Source: owner 2026-12-29, on 1.1.0 rc.3 (Android, Play internal): "One issue overall with app is slow tab switching with map colours".

## Why it was slow (read from the code)
- Every tab has its own colours, and the phone map was handed a whole new 166 kB style for each. Mapbox then drops its sources, tiles
  and every section's label.
- The tab left behind also gave up its labels. Each switch cleared and wrote a label for every river piece in every tile held, one call
  to Mapbox per piece (it has no call for many at once).

## What changed
- Between tabs 1 to 63 values differ, in the same 189 layers. Only those are written to the loaded style (`native/stylePatch.ts`,
  `native/mapbox/useStyleJson.ts`). Another theme, satellite or another map file still loads whole.
- A tab's labels stay on the map while another tab is open (`Colouring.park`, `shell/parked.ts`), and are picked up again on return.

- On an iPhone the binding keeps a copy of each label layer and writes all of it back when any property is handed. The Mac saw it on b134f19db: the
  flow arrows stood in the Rules colours on Conditions. The binding patch now reads the layer again before both of its writes.
- A new salmon, gear or closure file still loads the style whole: its values must never be drawn over the labels of the last file.
- River lines could keep the last tab's colour until the map was moved: seen by the Mac on the build joined with T2151, on Android and iPhone (Level to
  Temp 3 of 3, Flow to Temp 0 of 3). What fits: only the first kind sends labels right after the layers are written. So the labels now wait until the map has drawn
  the new look, at most a second (`native/mapbox/lookWait.ts`). The cause inside Mapbox is a guess until the Mac has tried it: the Developer card's
  "River labels wait for a new look" turns the wait off, and "Colours fade in" turns Mapbox's 0.3 s fade off, the second suspect.

Label calls per switch, counted with the real colouring code on staging's tiles (2026-12-29; no phone):

| map | before | first visit to Conditions, after | every later switch, after |
|---|---|---|---|
| just opened (2 tiles) | 244 | 122 | 0 |
| after 20 moves (71 tiles) | 2,378 | 1,189 | 0 |

The count of 0 holds while the map has not moved and no new data came; tiles loaded meanwhile are labelled as they arrive.

## Repeated reads, found on the way (owner 2026-12-29, on the question "Fix the slower opening of Conditions in rc 4 too?": "Fix both repeated reads")
The Mac's speed test of rc.3: a map tap to Conditions on Norrish Creek took 837 and 790 ms (rc.1: 383 and 387), with 600 database reads (rc.1: 16).
- The waters with a salmon notice (290 on 2026-12-29), two reads each, were read again on every water opened and every way back to the Rules
  tab, and the map then labelled its tiles for them again. Now they are read once and kept (`useIssueColour`). Seen in a web build on staging data
  with Salmon on; why rc.1 made only 16 reads is not known, since its code is the same.
- The distance to a gauge (T1844, after rc.1) asks the name of every reach on the way, again for each gauge. On 1,086 stretches of 12 rivers on staging's
  release: at most 783 reads per opening before, 100 after, and the same answers (`routesOf`).

## Seen on the Mac (10e7178de, 2026-12-29, simulator and emulator)
- iPhone: the flow arrows keep the flow's colours from Rules to Conditions, after zooming and after Facts and back; river names as on rc.3.
- Android: no grey flash and no whole style load between tabs, in light, dark and satellite. Going to Rules, some switches show dashed rivers in
  one frame 0.1 to 0.2 s after the tap. Left as it is: a dash changes at once and a colour fades, and rc.3 has a pale moment there.

## Not verified
- The wait for the new look on any phone. It can show a first visit's colours, and those at the start of the app, up to a second later than without it.
- No time on a phone yet, before or after. On an iPhone each zoom reads the label layers twice more: whether a real iPhone shows it is not known.
