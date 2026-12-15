# T1578 — The Facts map still takes a very long time to open

Status: OPEN — rc.4; left (Claude): time the open on the Pixel, find the slow step, fix, before/after numbers

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1578 | Facts map still slow to open | OPEN | | rc.4: measure, fix, numbers |

Source: owner 2026-12-14, on the rc.3 build (Fraser River, Bridge Creek):
"Also it still takes a very long time to openopening from depth has no greyed out stuff for not selected items".
"Still": T1506 (Facts map opens fast) and T1569 (stream tap to Conditions, merged #915) did not make it fast enough.

## Work
Measure the Facts tab's map open on the emulator, from a stream and from a lake, from Runs and from Depth. Find the
slow step and fix it. Report the numbers in words (no proof pictures in git). Phone first; check web too.
