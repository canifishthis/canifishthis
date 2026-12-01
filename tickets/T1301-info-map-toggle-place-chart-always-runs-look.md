# T1301 — Info map: the toggle stays put, the chart always shows, runs look better
Status: OPEN — A and B in the T1296 batch, lane M (the Info map); C answered by T1332's F5 runs table (closes with its PR)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1301 | Info map: the toggle stays put, the chart always shows, runs look better | OPEN — A, B in T1296 (lane M) | — | C: closes with the T1332 Info UI PR (F5); A and B in T1296 |
Owner 2026-11-29 (for a future release): "for info when switching from depth to runs the toggle should stay in same
place. Also the chart in info should always show the chart even if on main map it wouldn't at the zoom (could also
not show other streams if it helps) this is for future release. Also we want to improve the run appreance then too..."
## Work
- A. Switching the Info picker between Depth and Runs: the toggle keeps its place on screen (nothing above it changes
  height, it does not jump).
- B. The Info map always draws its chart (depth chart or runs) for the water shown, at every zoom, also where the
  main map's zoom rules would hide it. Allowed if it helps: do not draw other streams on the Info map.
- C. A better look for runs on the Info map: 2 to 4 whole options with pictures to the owner before building.
## Acceptance
A: the toggle's position is the same before and after a switch, pinned by a test. B: a small lake and a short stream
show their chart at the zoom the Info map opens at. C: the owner picked a look.
Depends: T1297 (Info tab, in 0.10.0). Size: M. Owner: picks the runs look (C). Default: n/a.
## Owner
- [x] 2026-11-30 — C: does T1332's F5 (the card's runs table: a row per fish, month columns, a tap opens its lanes) also
  answer the runs look? → "Yes, F5 closes C" (2026-11-30): the Info map's Runs colouring stays as it is; C closes with
  the T1332 Info UI PR.
