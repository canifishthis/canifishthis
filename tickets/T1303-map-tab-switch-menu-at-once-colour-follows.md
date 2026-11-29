# T1303 — Switching map tab: the menu shows at once, the colour follows; faster colouring

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1303 | Switching map tab: the menu shows at once, the colour follows; faster colouring | OPEN | — | after 0.10.0: measure first, then A and B |

Owner 2026-11-29 (for a future release): "when switching map tab. The menu should load instantly then the color could
follow right now fresh cache it takes a long time to switch over and it is jarring. We could also work on speeding
up colouring maybe."

## Work
- Measure first: on a fresh cache, the time from the tap on a map tab (Rules, Conditions, Info) to the tab's bar and
  menu showing, and to the map's colours being right; name what the wait is (data fetch, colour expression build,
  style change).
- A. The tab's bar, picker and menu show at once on the tap; the map keeps what it had (or a neutral colour) until
  the new colours are ready, then changes once. No blank or frozen screen, and a shown state while it waits (W46: no
  silent wait).
- B. Make the colouring itself faster, from what the measurement names.

## Acceptance
On a fresh cache the menu shows within one frame budget of the tap (number set from the measurement); the colour
change is one step, never a flash of the wrong tab's colours with the new tab's key.

Depends: none. Size: M. Owner: no. Default: n/a.
