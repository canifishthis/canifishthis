# T1707 — Website bugs: the report form, the arrow keys, screens held sideways

Status: IN PROGRESS — merged, but for r11-look-1, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1707 | Website bugs: the report form, the arrow keys, screens held sideways | IN PROGRESS | — | the pull request of r11-look-1 |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row; no notes on them).

| hunt ref | what was wrong | now |
|---|---|---|
| r2-web-10 | closing the report form lost what the reader had typed | it is there when the form is opened again from the same place, until it is sent or the app closes |
| r2-web-11 | a report from a water opened by link gave a map position the reader never saw | a map that was never on screen is left out |
| r2-web-12 | the website's Map choice said "Works offline" | only the phone app says it |
| r2-web-13 | arrow keys did nothing in a group of radio buttons | they move to the next choice and take it, as a browser's own do |
| r2-web-14 | "This is what will be sent" left out the kind of problem and the email | both are shown; Share and email carry the kind of problem |
| r6-sheets-2 | with a phone sideways the calendar's month arrows and Done were above the screen | the calendar scrolls under its title when the window is too low |
| r6-sheets-4 | with a phone sideways the glossary's letters went below the screen and a press jumped to another letter | every second or third letter is drawn, and a press reads against those |
| r11-look-1 | with a phone sideways (or a laptop at 200 % zoom) the Facts tab was all map: the facts under it were 0 px tall | in a window under 520 px tall the map takes its least height and scrolls away with the facts |

- No new words: the preview uses the form's own labels.
- A draft is held in memory only, one for each place a report is asked from. It is never written to the device.
- The lists that close when a row is pressed (the water's parts, the gauges) keep arrows that only move; Enter chooses.
- The space bar on radio buttons is a newer finding (r8-unread-1) and waits for Dawson's answer.
