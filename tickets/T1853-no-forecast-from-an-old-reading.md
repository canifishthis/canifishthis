# T1853 — A gauge that stopped before a storm made the flood forecast look normal

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1853 | A gauge that stopped before a storm made the flood forecast look normal | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r32-seasons-1).

## What was wrong
One of the Province's forecasts (COFFEE) is put on the gauge's last reading: the app shows how much the river changes from there. A gauge that
fell silent before the rain left a low reading, and the days ahead were worked out from it, for as long as the gauge was silent.

## What changes
- A reading older than 6 hours (`READING_MAX_AGE_MS`, the limit the page itself uses) starts no forecast. Each of flow and level by its own time.
- The days of a forecast that stands on its own (CLEVER, ELF) stay. A gauge with no other forecast has no days until it reports again.
- The change ("about 5× today's flow") stays: it compares a forecast with itself. The rank of its last day goes, it came from the reading.
- A station whose file did not change is worked out again once, when its reading passes the limit.
- A station the source did not answer for loses those days too (`ageGate`).
- A run that uses stored output again does so only for the same flow, and never a forecast that is past its time, or a file made in ice
  (T1845). Before, the ranks of the change stayed the morning's. Ice that comes while the gauge's own file is the same is in the station's
  file one run later.

The apps already installed get this: it is in the feed.

## Owner
- [x] 2026-12-24 — Is it a bug? (r32-seasons-1) Yes, on the findings page. The card's fix was: "Do not use a reading that is older than 6 hours.
  Show no forecast for such a gauge until it reports again, unless another good forecast is there."
