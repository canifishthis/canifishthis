# T1741 — The purple line on Facts has no gap

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1741 | The purple line on Facts has no gap | IN PROGRESS | — | the pull request, then the phone check in the release pass |

Release: this release
Affects: both apps

Source: Dawson's own report of 2026-12-22 (Chehalis River).

## Fixed here
| what was wrong | why |
|---|---|
| the purple line (how far fish swim up) skipped a middle stretch when Conditions was opened before Facts | the gauge route reads the map file only near its spot and its gauge; the piece of a section it read was kept as the whole section, and Facts then drew that piece |

## Owner
- [x] 2026-12-22 — "i meant the purple part skips a middle sectio n"
- [x] 2026-12-22 — Fix the purple line that skips a stretch of river? → "Yes, fix it for 1.1.0" (card)
