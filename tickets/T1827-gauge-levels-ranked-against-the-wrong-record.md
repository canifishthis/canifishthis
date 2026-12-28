# T1827 — Gauge levels were ranked against a record they can't be compared with

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1827 | Gauge levels were ranked against a record they can't be compared with | IN PROGRESS | — | the pull request, then the Mac's data build (`clim.json`) |

Release: this release
Affects: both apps

Source: the bug hunt, round 18 (r18-gauge-1, 3 and 4), confirmed by the owner on the findings page.

## What was wrong
1. **Somass River (08HB017).** One year of four (2003) was read 3 to 4 m higher, on another zero. So no level could be "higher than normal".
2. **Where the tide moves the level** (the lower Fraser). One moment of the tide was ranked against whole-day averages, so the same day
   said "Far lower" at low water and "Far higher" hours later.
3. **Moffat Creek (08KH019).** Its zero moved by about 1 m on 2026-07-07. On 9 of 168 days the level was still ranked.

## What changes (levels only; flows are as before)
- `climatology.odd_first_year`: a first year that stands alone, 1 m or more off, with the later years in agreement, is cut off. The Somass
  then has under five years of levels, so its level is not ranked in a flood (T1823), and has a range from 2024 on.
- `clim.json` names the tidal gauges (`tidal`). Both publishers rank the average of the last tidal day (24.84 h) there. The number shown
  stays the newest reading. With under 23 hours of readings the level is not ranked.
- `clim.json` names the gauges whose zero moved on a day not settled yet (`unsettledLevels`, the `proposed` rows of the datum file). From
  that day on the level reads "Too new to say if this is high or low." Today these are Moffat Creek and the Kiskatinaw (07FD001, whose zero
  moved on 2026-08-05): the same fault, so the same rule.

A `clim.json` made before this has neither list: the publishers then work as before. So this needs the Mac's rebuild of `clim.json`.

## Moffat Creek is a constant offset
All 112 later days with a flow fit the old record with +1.011 m. So the better end is to accept that row and correct the levels, as the owner
says. The code refuses it this year: the line of this year would mix two zeros (T1065 item 3). Until then the level is not ranked.

## Owner
- [x] 2026-12-23 — the Somass, the tide (r18-gauge-1, 3): "yes" to both.
- [x] 2026-12-23 — Moffat Creek (r18-gauge-4): yes, "unless it is a constant offset idk".

## Found by the second reading, not here
- A level alert "above the 90th percentile" at a tidal gauge still compares one moment of the tide (`app/packages/core/src/alerts.ts`).
- The week before a saved spot places Moffat Creek's daily levels in the old record (`app/packages/data/src/spots/leadup.ts` `weekGauge`).
Both were so before this ticket. They go to the owner's findings page first.
