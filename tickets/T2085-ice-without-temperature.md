# T2085 — Ice at a gauge that sends no water temperature is not high water

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2085 | Ice at a gauge that sends no water temperature is not high water | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-ice on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- In frost, gauges that send no water temperature still call ice high water. You said yes to not calling ice high water. That fix only works
  where the gauge also sends a water temperature, and more than a third do not: 158 of 432 on October 23, many in the Kootenays, the
  Cariboo, the Peace and the north. Such a gauge can still say “Far higher than normal”, colour the rivers around it, and ring a “High”
  alert.

## What it does now
- A gauge that sends no water temperature is judged by the nearest gauges that send one. All of them at 0.5 °C or colder, and its own flow or
  level in the highest quarter: it gets the mark `ice` and no rank, as a gauge with its own cold water does.
- The mark stays until one of those neighbours, or the gauge itself, is measured above 1 °C. After its own cold water the gauge is not judged by
  others for a day, as before. Where no temperature at all is known, the mark stays.
- The index, the gauge's own file and `obs.json` (`ice`, the alert check) take it from the same mark. No new words, no new key in the feed.
- Code: `app/workers/feeds/src/gauges/iceNear.ts` (who is asked) and `iceGate` in `publish.ts` (what follows).

## The limits, and why
| limit | why |
|---|---|
| three nearest within 75 km, at least two, all cold | one cold creek or one bad thermometer marks nothing; one mild neighbour stops it |
| same drainage basin (station number, first three signs) | keeps coast and inland apart; it and the distance stand for height, which no list has |
| 250 km in the Liard's basin (10) | gauges stand about 200 km apart there, and there is no mild coast |
| lakes, outlets, gauges below a dam: never judged, never asked | their water stays warm in frost. By name, and 33 more by a list in the code |
| a neighbour's temperature is at most 6 hours old | the limit of every reading; an older one is not used |
| October to April only | from May high water is snowmelt, and a dead thermometer must not hide it |
| a gauge whose own water was above 1 °C in these days is not marked by others | its thermometer is only silent |

A real flood in frost: rain on snow or a breakup hides the rank only while every neighbour stays at 1 °C or colder. The number, a forecast that does
not start from the reading, and an alert on the angler's own number go on, as T1845 decided for gauges with a thermometer.

## Counted
- Index of 2026-10-23: 159 of 432 gauges have no usable temperature. 101 have neighbours that can speak; none is marked, for no water was that cold.
- The same index with all inland water set to 0 °C: 56 of the 101 stand among iced neighbours, and 7 of them rank high enough for the mark.
- The recording of 2026-10-28: 8 of 21 send none; the Akie River (07EA007) is marked, between the Finlay at 0.17 °C and the Ingenika at 0.2 °C.

## Not here
- 58 of the 159 have no neighbours that can speak, or are lakes and outflows: they are ranked as before. Among them Dore River, the Fraser at
  McBride and Red Pass, Blue River, Sikanni Chief River and the three rivers of the far northwest (09). Saying so there needs new words.
- The list of gauges below a dam or lake is made from ECCC's names and drainage areas, not from HYDAT's own mark, which this machine does not have.

## Acceptance
- [x] `gauges.robust.test.ts` "(T2085)": a whole run marks the silent gauge in the index, its file and `obs.json`, and frees it when the water warms.
- [x] `gauges.ice.test.ts` "(T2085)": the limits, the season, how a mark ends. The T1845 test of one day now says that the mark stays.
- [x] Seen failing on the old code, then passing. The saved run (`gauges-golden.json`) changed for 07EA007 alone.
- [ ] Not checked: a real winter day. Staging's feed could not be reached from here.

Size: S.
