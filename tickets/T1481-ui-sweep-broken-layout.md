# T1481 — UI once-over: walk most screens on both phones and the web, find broken layout like T1480

Status: DONE — 2026-12-11 (93c5c829f: the sweep, `T1481-files/sweep.md`; its finds are T1483-T1489 and T1491, each its own ticket); 0.12.1 (owner 2026-12-09: "a general ui navigation of most pages looking for broken ui like that")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1481 | UI once-over: walk most screens, find broken layout (T1480-like) | DONE | 93c5c829f | — |

Source: owner 2026-12-09, after T1480 (Layers ground-card tags spilling out of their cards on iOS 0.12.0 build 50).
He asked for a new chat to look over the app's screens for other breaks like that.

## What counts as broken
Text or a tag running out of its box or over other text; cut words or glyphs; overlapping parts; a part off the screen
or under the notch / home bar / keyboard; empty boxes or wrong-height cards; a sheet that cannot scroll to its end;
a control too small to tap; dark-mode or largest-text breaks. Not taste: a look that works is not a find.

## Work
1. A list of screens and states (map, search, day picker, Layers, legend / map key, a water page's Rules / Conditions /
   Info / Map tabs, gauges, salmon, spots and saved spots, corridors, settings, about, notices, update and offline
   banners, first run, errors). States: online / offline, largest text size, dark mode, smallest phone width.
2. Walk them on iOS (`n1_iphone_mapbox`), Android (`n1_pixel_mapbox` or `n1_pixel_b`) and the web (desktop + narrow).
   Use the test bed where it already goes (`largest-text`, `new-screens`, `step-shots`); by hand elsewhere.
3. Each find: one picture and a ticket (one break per ticket, 0.12.1 unless the owner says otherwise), batched into
   one question set for the owner. Fix nothing in the sweep itself.
4. The list of screens walked, with pass / find each, goes in `T1481-files/sweep.md`.
Load the ui-change skill (AGENTS 34c). Heavy jobs through `scripts/heavy.sh`. Size: M.
