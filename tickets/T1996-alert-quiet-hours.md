# T1996 — An alert is quiet for 12 hours after it rings, unless the water rises a lot

Status: IN PROGRESS — branch fix/T1996-alert-quiet-time

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1996 | An alert is quiet for 12 hours after it rings, unless the water rises a lot | IN PROGRESS | — | merge |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r90-seasons-1).

| what was wrong | fix |
|---|---|
| water that sways over the line rang one alert up to 27 times in 61 hours (Adams Lake 08LD003, ±10 cm; the Stellako River 08JB002, 3.1 to 4.9 m³/s) | a crossing in the 12 hours after a ring is not told (`ALERT_QUIET_MS` in core `alerts.ts`) |
| a flood in those 12 hours must not be missed | a big rise still rings: twice the flow, or 30 cm of level, over the line and over the reading it last rang on |

## Owner

- [x] 2026-12-25 — q-words-131, "How long should an alert stay quiet after it rings?": "12 hours". His note, verbatim: "Maybe could make
  exceptions to big rises ? Like if it is significant. "
- [x] 2026-12-25 — q-words-134, "How big must a rise be, to ring in the 12 quiet hours?": a, "Twice the flow, or 30 cm of water level". The card
  had the new words below, and said that a smaller second rise is never told.

## The size, from real readings

424 gauges, 2026-12-22 to 25, a storm; each gauge with 11 lines spread between its lowest and highest reading (8,250 alerts):

| | rings | most by one alert |
|---|---|---|
| before | 8,497 | 47 |
| 12 hours quiet | 7,182 | 7 |
| and a big rise rings | 7,215 | 7 |

- The Stellako went from 3.11 to 5.15 m³/s (1.7 times) and Adams Lake from 1.347 to 1.464 m (12 cm): neither rings as a big rise. At 1.5 times
  the Stellako is near the edge. Twice the flow was 20 cm of level at the middle gauge (91 gauges).
- Example: the Bull River near Wardner (08NG002), an alert above 3.5 m³/s. It rings on Dec 23 at 12:00 (3.63), falls to 3.31 at 17:00, and
  is over the line again at 20:00 (3.67): quiet. On Dec 24 at 06:30 it is 10.4: it rings.

## Notes

- A crossing that was not told is kept: a big rise after the 12 hours, before the water goes back, rings too. The end of the 12 hours by
  itself rings nothing.
- An alert for water going below has no exception. Water that never went back over the line rings no more, as before, however high it goes.
- Not told either: a second crossing in the 12 hours that then stays over the line, below twice the flow.
- The new words. More, Notifications: "An alert tells you when the gauge crosses its line. It is ready again after the reading crosses
  back. In the next 12 hours it tells you again only if the water rose a lot." On the form: "You get a notification when it goes above. If
  it goes above again in the next 12 hours, you get one only if the water rose a lot." For below: "… you do not get one."

## Test on the Mac

None before the merge.
