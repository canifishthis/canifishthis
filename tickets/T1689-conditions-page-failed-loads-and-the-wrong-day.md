# T1689 — Conditions: failed loads read as no gauge, and forecasts a day late

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1689 | Conditions: failed loads read as no gauge, and forecasts a day late | IN PROGRESS | — | the pull request; the words for a failed live reading and for a quiet gauge (T1688) |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| web-use-5 | a download that failed said "This water has no gauge" on a gauged river, with no way to ask again. It now says the gauges could not be loaded, with Try again; the watershed's line has the button too |
| r6-long-1 | the watershed's "Now" line kept its first answer while the page stayed open. It now follows each new gauge file and the day |
| r2-time-1 | after midnight, or with yesterday's gauge data kept offline, each forecast was shown a day late (today's as tomorrow's). The days are counted again from today once, where every page reads them; a day that has passed is gone and one not reached is missing |
| r4-appread-1 | with no answer to give, the small map of the gauges stayed on the last part's place after a step to another part |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
