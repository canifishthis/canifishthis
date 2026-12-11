# T1535 — The phone app warms up what a first tap needs, so the first Facts (and other tabs) open fast

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1535 | first load of a lake in Facts took very long; the app warms up data, map style and screens so first taps are snappy | OPEN | — | measure, then warm up |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "first load of a lake in facts took foreverrrrrr to load. we need to have a way that the app (maybe not
webapp) but definitely the app should be able to warm up stuff so clicks are super snappy right away."

What to do: measure first (AGENTS 42) the cold first open of a lake's Facts vs the second on `n1_pixel_mapbox`
(data read, decode, map/style load, screen mount). Then warm up after start-up, in idle time, whatever the measure
blames (open the data files, parse indexes, pre-mount the tab screens, warm the Mapbox style). Phone first; the web
only if cheap. Shares the depth-chart part with T1506. Proof: before/after cold numbers.
