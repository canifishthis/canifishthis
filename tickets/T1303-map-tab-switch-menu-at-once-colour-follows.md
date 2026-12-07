# T1303 — Switching map tab: the menu shows at once, the colour follows; faster colouring
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1303 | Switching map tab: the menu shows at once, the colour follows; faster colouring | OPEN | — | STOPPED in step 5: measure on a device first; A may need a look choice |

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

## Findings (T1411 step 5, behaviour lane)
Not built. The ticket says measure first, on a fresh cache, on the phone (tap to bar/menu, tap to right colours), and the
wait names what B fixes; a lane without a device cannot measure that. A "neutral colour while it waits" is a look and
needs a pick (options: keep the last colours; a plain neutral; a shown loader line). Next: the main chat times it on
`n1_pixel_mapbox` (cold cache), then A/B are built.
