# T1569 — Opening a stream's Conditions from a tap is very slow

Status: OPEN — owner 2026-12-14 (phone, Pixel, rc.3 build), for the rc.3 rebuild

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1569 | Tap on a stream → Conditions is very slow | OPEN | — | measure on the emulator, find the cause, fix, before/after numbers |

Source: owner 2026-12-14: "when clicking on stelream to open conditions it is super slow." (Chehalis River, Pixel.)

## Work
Reproduce on the emulator (n1_pixel_mapbox, HEAVY_LOCK lock 1): time from the tap on a stream to the Conditions tab's
reading and chart drawn, for a few streams (with and without a gauge). Find what blocks (gauge pick, feed fetch, chart
data, the map card). Fix, and give before/after times in the ticket. Add the timing to the test bed's speed report if it
is not there.
