# T2195 — The Conditions map shows flow and clarity together, with the big changes coming and one card

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2195 | The Conditions map shows flow and clarity together, with the big changes coming and one card | IN PROGRESS | | The merge of its pull request; the clarity file itself, which the feed does not offer yet |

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

Looked at on the iPhone simulator and the Android emulator on 2027-01-02 (no real phone), from two commits before the last: the map, arrows, taps, temperatures, card, key and dark mode were right, and the crash of the first look (Key on
the iPhone) was gone in about 30 tries. Not seen there: the drops and the forecast choice (staging offers neither file yet), and the last change: with no room for four lines of it, the open key takes the place of the days.
Sideways in a phone's browser was looked at on the web.
