# T1674 — Three lines that said the wrong thing: the Runs key, a week of drizzle, a link past the book's end

Status: IN PROGRESS — built; the words wait for Dawson's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1674 | Three lines that said the wrong thing | IN PROGRESS | — | the word pick, review, merge |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes to each ref below. The words are proposals.

| ref | what was wrong | now |
|---|---|---|
| r5-again-3 | the Runs key said "In the water now" on any day of the slider | on another day: "In the water on this day", "A run here, not on this day" (`runsKey`); today as before |
| r2-fuzz-5 | a saved visit said "0.4 mm of rain in the week before, on 0 days." | "0.4 mm of rain in the week before, less than 1 mm on any day."; a trace is "No rain in the week before." |
| web-use-8 | a link to a day after the regulations end answered "Open" | opens on today with "The regulations here do not cover the day this link names, so today is shown." |

The last one is the Shell's (`afterRange`), so the website's links and the phone's app links behave alike.

## Owner
- [x] 2026-12-22 — Are these three bugs? → yes to each on the findings page (2026-12-22)
- [ ] 2026-12-22 — The new words: A as built, or other words? Asked on the findings page.
