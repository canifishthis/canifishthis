# T2014 — The rules can be read on a phone held sideways

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2014 | The rules can be read on a phone held sideways | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: bug hunt round 101, r101-open-1 (medium, also in 1.0.0).

## The bug
With the phone sideways the fixed header (the water's name, the part, the class, the day, the tabs, the land note) filled the screen. Of a screen
320 px high the Skeena above the Babine had 23 px for the rules, and the Vedder 41. Scrolling did not help.

## Built
- In a low window (under 480 px, `useLowWindow`, as the Map and Facts pages already do) the name, the part, the class, the day, "Other parts" and
  the land note scroll away with the page. The four tabs stay under Rules / Conditions / Facts / Map.
- A tab still lands its section just under the tabs. "Keep" goes to the start of the Keep rules, not to the name above them.
- `RegsHeader` is drawn in two pieces there; `stickyRow.web.ts` / `.native.ts` hold the row that stays. A turned phone keeps what was opened.
- An upright phone and the desktop's side column are not changed. The phone apps are upright only.

## Checked
Room for the rules once scrolled, in the web app on staging data:

| screen | Skeena before | Vedder before | now, both |
|---|---|---|---|
| 740 x 320 | 23 px | 41 px | 177 px |
| 640 x 360 | 63 px | 81 px | 217 px |
| 844 x 390 | 93 px | 111 px | 247 px |
| 390 x 844 (upright) | 547 px | 565 px | the same |

- Also 932 x 430, a 1280 x 400 window, dark, a link that opens on Gear, all four tab presses, and a turned phone with a fold open.
- Not checked: a real phone, and larger text.

## Owner
- [x] 2026-12-25 — r101-open-1, on the findings page: yes. The card: "Yes, fix it: The rules can be read on a phone held sideways." with
  "In a low window the name, the part, the day and the land note scroll away. Only the tabs stay."
