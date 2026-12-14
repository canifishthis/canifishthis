# T1568 — Conditions chart: the read-out's value is hidden under the zoom buttons

Status: OPEN — owner 2026-12-14 (phone, Pixel, rc.3 build), for the rc.3 rebuild

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1568 | Conditions chart read-out value hidden under the zoom buttons | OPEN | — | ui lane: options (34d), owner picks, both engines |

Source: owner 2026-12-14, screenshot of Chehalis River, Conditions, "72 h + forecast", bar dragged to 2026-12-16 22:00:
"Cant see number here. It is cut off..." The read-out line above the chart shows "m³/s  2026-12-16 at 22:00 PT ·" and the
value itself is under the − / + / ⤢ zoom buttons (they sit on the same row). Same screen: the sticky header ("Crosses
private land" chip) also covers the top of the big reading line when scrolled ("32.1 m³/s · 9.68 m water level" half cut).

## Work
The read-out's number is always readable whatever the date text length and phone width: the zoom buttons and the read-out
do not share a row (or the read-out wraps). Check the sticky header does not cover the reading line. ui-change skill;
2-4 options built in the app, shot from the real screen; owner picks (AGENTS 34d). Phone (Mapbox) and web.

## Owner
- [x] 2026-12-14 — picked A (read-out on its own row; pinned head = back, tabs, name; access chip and parts line scroll away, reversing T1358's pinned tags). Decision: docs/OWNER-RULINGS.md, "The Conditions chart read-out and the pinned head".
