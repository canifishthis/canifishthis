# T1685 — The gauge feed judges flow, level and temperature each by its own rules

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1685 | The gauge feed judges flow, level and temperature each by its own rules | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| r3-flow-1 | 39 gauges said they report no level (or no flow): the newest row had only one of the two. Each is now its own newest number, at most 6 hours older than the newest row, and is said with its own time. A level is checked against the record with a flow of the same row |
| r3-flow-2 | a COFFEE flow forecast stayed on the morning's place all day: it is scaled by the gauge's reading, so it is worked out again with each new reading |
| worker-2, gauges-5 | a forecast that failed once, or that came for a gauge whose own file failed, was gone until the next day. The next runs ask for exactly those again, and the status page says how many are missing |
| r4-gaugepy-1 | at the crest of a big flood the level lost its place in the record ("Too new to say if this is high or low."). In the highest tenth of flow, a high level counts when it has only risen with the flow since a day, within the last 5, that agreed with the record. Four real floods are test cases |
| gauges-2 | a creek that is dry on this date in most years was called far below normal at 0. A value many years share ranks in the middle of them (feed and app) |
| r4-gaugepy-2 | the map showed water of -8.2 °C. A temperature under -0.5 or over 35 °C is not published, and such ones already kept no longer count |
| r4-gaugepy-3 | a temperature up to a day old stood under "Water temperature now". It has the 6 hour limit of flow and level |
| r4-again-5 | a gauge whose water type failed to load was saved as "not said" and never asked again. A failed one is not saved, and the run names it and exits 1 |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22). The limits -0.5 °C and 35 °C were in the suggestion he said yes to
