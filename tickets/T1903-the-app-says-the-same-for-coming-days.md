# T1903 — The app says the same for the coming days as for today

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1903 | The app says the same for the coming days as for today | IN PROGRESS | — | its pull request, then a deploy of the feed worker |

Release: this release
Affects: both apps

Source: the bug hunt, round 46 (r46-cond-1, -2, -5, -6, -7, -8), each with Dawson's yes on the findings page.

## In the feed worker (live with its next deploy, wanted by December 31)
- **Ice (r46-cond-1).** Where ice lifts a gauge, today has no answer. Tomorrow was "Far higher than normal": CLEVER starts from the lifted number. Now a
  forecast that starts near the reading has no rank there. One that starts 1.5 times away or more stays (`farModels`, T1841).
- **No flow since October (r46-cond-2).** The Petitot sent its last flow on October 24, and CLEVER repeats it for each day of December. After 7 days without
  a flow, a forecast that starts near that last flow has no rank. Where no last flow is known, none has. The Fraser at Mission keeps its forecast: it starts
  far from the flow of July. The 7 days are Claude's choice. A gauge silent for hours or a few days is as before (T1853).
- `change.ends` in the index: the last day of the forecasts behind a change. An older app does not read it.

## In the app (core `changeWords.ts`, `change.ts`)
| Before | Now |
|---|---|
| "On Saturday the river has the most water ... On Saturday the river has the least water ..." | "On Saturday the river changes a lot: from about 55% less to about 13 times as much as today." |
| "On Thursday the river has the least water: about 90% less than today." (that day also goes over today) | "On Thursday the river changes a lot: from about 90% less to about 70% more than today." |
| "In the next 10 days the river can have about 30% less water than today." (the forecast ends on Monday) | "By Monday the river can have about 30% less water than today." The title there is "EXPECTED CHANGE". |
| "This change comes from ELF alone (08EF006). ELF cannot predict a rise. ..." under "Rising" | "This forecast comes from ELF alone. ELF does not know about rain or snow melt, so the app is not sure of this rise." |

- Where ELF gives such a rise for half of the answer or more, the page does not say "The app is fairly sure".
- Where ELF gives a smaller part: "Part of this forecast comes from ELF alone (08MG013). ELF does not know about rain or snow melt."
- The map key: "only ELF made this forecast. ELF does not know about rain or snow melt, so the app is not sure of a rise."
- Under a fall the old words stay.

## Owner
- [x] 2026-12-24 — No answer for tomorrow either, where ice lifts the gauge? Yes: "Unless the new donor gauge changes stuff here but yes it should match"
- [x] 2026-12-24 — No flow rank for the coming days from a flow of October? Yes.
- [x] 2026-12-24 — One sentence for a day that has both the most and the least water? Yes.
- [x] 2026-12-24 — Tell the low and the high of a day that falls far and also goes over today? Yes.
- [x] 2026-12-24 — "By Monday the river can have about 30% less water than today"? Yes.
- [x] 2026-12-24 — The new ELF sentence under a rise? Yes.
