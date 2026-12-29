# T2104 — The Stocked and Depth maps: lake names, chart marks and a depth bar

Status: IN PROGRESS — the depth bar is built, in its pull request; the rest waits for the owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2104 | The Stocked and Depth maps: lake names, chart marks and a depth bar | IN PROGRESS | — | the lakes' names on the Stocked map (ui-water-3), its numbers (ui-water-6) and the chart mark on the Depth map (ui-water-5) wait for the owner's pick of new pictures |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-water-3: How should the Stocked map show the names of the lakes? → "A: Map style" (2026-12-28)
- [x] 2026-12-28 — ui-water-7: Show the depth colours in a lake's own Key? → "A: This lake" (2026-12-28)
- [x] 2026-12-28 — ui-water-5: How should the Depth map show lakes with only a chart? → "A: Chart mark" "Chart mark but make it obvious which have vectors too with charts when zoomed out. Also combine when zoomed out." (2026-12-28)

## What was wrong
- **On the Stocked map, the stocked lakes lose their names.** The badge pushes the name off the map. Devils Lake is
  not stocked and has its name. Rolley Lake is stocked and has none.
- **A lake’s own depth map does not say what its colours mean.** Elk Lake has several blues. Its Key has one line:
  “boat launch”. The bar with metres is only on the big map.
- **The Depth map hides most lakes that have a depth chart.** 2,348 lakes have a scanned depth chart. More than 1,800
  of them are grey on the map, the same as a lake with nothing.

## Work
- ui-water-3: The name by the mark, in the same blue letters as other lakes.
- ui-water-7: A short bar with only the depths that this lake has, and larger numbers.
- ui-water-5: A chart mark and the name on each lake that has only a chart.

## Built (2026-12-29)
- ui-water-7: `LakeDepthKey` heads the Key of a lake's Facts map: the steps up to the lake's deepest depth line (`lakeDepthKey`), in metres or
  feet, on the shallow lakes' own steps where the map uses them. The Key is there with no boat launch too. A deep lake on a narrow phone
  has its numbers on two lines. The bar does not explain the dotted "Not charted" water: those words were not on the card.
- From "Small repairs: Conditions, Facts and Spots" (ui-g-water):
  - 1: 72 h, 1 week and Year stand only while their chart is on the page.
  - 2: Done brings the map back to its own height, the chart still on it; a tap on the chart's name makes it tall again.
  - 3: the Runs slider ends 14 px sooner, so the middle of the handle stays about 28 px from the screen's edge.
  - 4: "Fish runs here" stands above "Fish seen here".
  - 5: a lake with no depth colours is the normal lake blue on its own page; the big Depth map keeps its grey.

## Acceptance
- The web map and the phone map draw the same marks.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
