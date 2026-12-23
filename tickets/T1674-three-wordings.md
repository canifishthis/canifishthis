# T1674 — Six things said wrong or not at all: the Runs key, drizzle, a late link, the 65+ price, closed evenings, print

Status: IN PROGRESS — built; every word picked

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1674 | Six things said wrong or not at all | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes to each ref below. Dawson picked every word (see Owner).

| ref | what was wrong | now |
|---|---|---|
| r5-again-3 | the Runs key said "In the water now" on any day of the slider | on another day: "In the water on this day", "A run here, not on this day" (`runsKey`); today as before |
| r2-fuzz-5 | a saved visit said "0.4 mm of rain in the week before, on 0 days." | "0.4 mm of rain in the week before, less than 1 mm on any day."; a trace is "No rain in the week before." |
| web-use-8 | a link to a day after the regulations end answered "Open" | opens on today with "The regulations here do not cover the day this link names, so today is shown." |
| kinds-3 | the Licence tab printed the $1.14 licence for disabled people, never the $5.71 one for people of 65 and over (p.5) | "If you are a resident of B.C. and 65 or over: You may buy the annual licence for $5.71." from the stored answer (`bookTerms`) |
| r6-combos-2 | three rivers the book closes 21:00 to 05:00 (Campbell in Surrey, Nicomekl, Serpentine; p.22) said so under game fish only; DFO's hour after sunset is later in August | "No fishing 21:00–05:00, salmon too" with its page, under DFO's hours (`salmonBookHours`, p.77, RULINGS L25). Not said on a day salmon is closed, nor where the book's hours are DFO's own |
| r2-web-9 | a printed water was one sheet, cut at the screen's edge | the whole open tab prints, without the map beside it (`printStyle.web.ts`); a closed fold prints closed |

The link past the end is the Shell's (`afterRange`), so the website's links and the phone's app links behave alike.

## Owner
- [x] 2026-12-22 — Are these three bugs? → yes to each on the findings page (2026-12-22)
- [x] 2026-12-22 — The three new lines (`q-words-18`: "Are these three new lines OK?") → "A: Yes, keep them" (picked on the findings page,
  2026-12-23)
- [x] 2026-12-22 — kinds-3, r6-combos-2, r2-web-9: are these bugs? → yes to each on the findings page (2026-12-22)
- [x] 2026-12-22 — r6-combos-2: what should the salmon part say about the night closure? → "A: “No fishing 21:00–05:00, salmon too”"
  (option picked on the findings page, 2026-12-22)
- [x] 2026-12-22 — The words for 65 and over (kinds-3): A as built, or B? → A: “If you are a resident of B.C. and 65 or over: You may buy the
  annual licence for $5.71.” (option a, picked on the findings page, 2026-12-22, `q-words-35`)
