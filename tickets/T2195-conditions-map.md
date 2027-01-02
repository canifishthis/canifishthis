# T2195 — The Conditions map shows flow and clarity together, with the big changes coming and one card

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2195 | The Conditions map shows flow and clarity together, with the big changes coming and one card | IN PROGRESS | | The look on a phone below; the second review; the merge of its pull request; the clarity file itself, which the feed does not offer yet |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: "We want both forecast and stained at same time. Even on map.", "Ideally the card will have less weird pathways to view data as well like level vs flow vs change vs clarity instead
combine it some?", "we rlwant to be able to show big changes in forecast too somehow and where it effects".

## Owner
- [x] 2027-01-02 — How should a big change show on the map? → "1. Arrow at the gauge" (with the drops, the new menu card and its words) (2027-01-02)
- [x] 2027-01-02 — How should the water temperature show when it is on in Layers? → "A. Labels at the gauges" (2027-01-02)
- [x] 2027-01-02 — How far towards the app's original style? → "D: square, hard shadow" (2027-01-02)
- [x] 2027-01-02 — How do clear water and "not known" look? (his words: "Also it is hard to tell gin clear vs a stream not having a clarity forecast. Maybe have empty drop for clear?") → "A: empty drop, dash for not known" (2027-01-02)
- [x] 2027-01-02 — Is a grey arrow okay where a big change is coming but not how high the river will get? → "Yes grey is fine there." (2027-01-02)

## What changed
- **One map.** The Conditions map always shows flow, now or on a day of the next seven. Level, Temp and Change are no longer maps of their own: the level is on the gauge's page and chart, the water's
  temperature is a switch in Layers (labels at the gauges, from 18 and 20 °C in a warm colour with a sign), and a big change is a round arrow at its gauge, in the colour of the flow it will reach.
- **A big change** (`core/bigChange.ts`): the flow moves at least one step of the scale away from today's, and to at least twice or at most half of today's water.
  A gauge in ice or with no reading
  keeps its arrow (`changeAhead`), grey where its height is not known, and a warning below a dam is one. Far out a river has one arrow (`onePerRiver`), from zoom 8 each gauge its own, with the day.
- **The rivers.** New flow colours, tested for colour-blind readers. A river with its own gauge is drawn wider than one that is estimated. Rivers stay at every zoom; the coloured areas of a far view are gone.
- **Clarity**, only where the feed offers its file (it does not yet): an empty drop is clear, half full stained, full dirty; a dashed river is one whose clarity is not known. With no file nothing is said of it.
- **The card** (`shell/ConditionsFoot.tsx`): the days, the colours from low to high, the drops, how many rivers in view change a lot (a press leaves only those in colour) and whose forecast it is. The whole key
  and the list of forecasts open in the card. With no change known the line is empty, since a dam can let water go without a warning.
- The dash for a river with no usual range (T1825) is a plain grey line now: a dash means clarity.

Known limits: past zoom 13 the drops stand further apart than the rivers need. With only the changing rivers in colour no drop is drawn. Temperatures show on Now alone. In `mapModes.ts` the branches of the old Level, Temp and Change maps, and the
map's own `temps` channel, are left for a follow-up.

## Test
`core/src/bigChange.test.ts`, `core/src/conditionsMap.test.ts`, `map/src/conditions-marks.test.ts`, `ui/src/conditionsMap.render.test.tsx`, `ui-native/src/shell/ConditionsFoot.test.tsx`.

On a phone, before the merge (none of it was seen on one): open Conditions, zoom from all of B.C. to one creek. The arrows, drops and labels are as large as on the website and sharp; a tap on a far arrow zooms to
its river, a near one opens the gauge; the map moves as smoothly as before; the card clears the home bar, and with the largest text nothing in it is cut.
