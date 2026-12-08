# T1303 — Switching map tab: the menu shows at once, the colour follows; faster colouring
Status: DONE (85f6c8d62, 7ab279995, 963c20c61). Measured on the phone: the menu shows 20-120 ms after the tap; the colours follow 0.2-0.7 s later (the phone's own style load). Owner picked B (the key moves at once), built on both engines and seen on both phones. Faster colouring (B of the work list): not claimed, the gain is inside the noise; the look cache cuts the warm switch's JS to 0.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1303 | Switching map tab: the menu shows at once, the colour follows; faster colouring | DONE — the key moves at once, the button busy until the colours land (owner B); kept looks for a tab switched back to | 85f6c8d62, 7ab279995, 963c20c61 | — |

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

## Lane b012/3, 2026-12-07 (measured on n1_pixel_b, fresh install; B partly built; A needs no new look)
Bench `tab-times` (new; `[tab]` lines from `tabProbe.ts`, test bed build only): tap, then ms to the render with the new tab
(`asked`), the commit's effects (`style handed`: bar, picker, menu are in that commit), the style loaded, the full frame, the
look said drawn (= the key under the map moves, and the pressed button stops saying busy). Machine busy (3 other heavy lanes):
numbers move 2x between runs.
- tap -> asked: 0-17 ms. tap -> menu (commit done): 20-120 ms, median 76 (Rules), 118 (Salmon), 66 (Standard), 37 (Conditions).
  So the bar / picker / menu ARE up within about 100 ms already; only the KEY and the pressed button wait for the colours,
  by the owner's T566 rule (key moves with the map), which A would reverse.
- tap -> colours (full frame, = key moved): 180-720 ms warm (median Conditions 498, Rules 330, Run timing 465, Salmon 683,
  Standard 549); first open 520-1450 (Conditions 1010, Run timing 1451).
- THE WAIT: after the style is handed (`loaded` at about 100-200 ms) the NATIVE style load and the tile re-layout take
  300-500 ms more with no JS involved (`loaded` -> `full`). JS on the switch is the smaller part: style compose 8-23 ms,
  paint-default pass 30-77 ms (Rules / Salmon / Standard), channel inputs 5-18 ms, swap relabel 5-140 ms,
  `setFeatureStates` 5-160 ms. Not a data fetch (the feeds are in by then); colour expression build is the compose + paint-default.
- B built: kept looks (`app/packages/map/src/native/lookCache.ts`, used by `usePhoneStyle.ts`): the last 6 composed looks are
  kept under their key and reused while the gauge / route inputs are the same objects. No look changes (same style object).
  Warm switches, compose + paint-default JS: median 51 -> 0 ms (Rules), 90 -> 0 (Salmon), 51 -> 0 (Standard), 14 -> 0
  (Conditions). Menu time median: Rules 76 -> 34, Salmon 118 -> 23, Standard 66 -> 16, Conditions 37 -> 37. Tap -> colours:
  NOT told from noise (Rules 330 -> 391, Run timing 465 -> 345, Salmon 683 -> 780, Standard 549 -> 604): the native load
  dominates, so no claim of faster colouring. Worst warm stall at the switch: Rules 80 -> 34, Salmon 104 -> 62, Standard 53 -> 0.
- A: not built, no waiting look needed. What the phone shows while it waits already is "the map keeps its last colours, the
  key keeps its last tab's key, the pressed button says busy" (T566). Making the key move at once would be a look: options
  (whole): A the current one; B key and button move at once and the map keeps the old colours (a key over the wrong colours
  for ~0.5 s, the T566 complaint); C key moves at once and a thin loader line shows until the colours land. Owner picks if he
  wants A changed. Pictures not made (nothing new to see until he picks).
- Next lead for B: the swap relabel and `setFeatureStates` (10-160 ms JS after the style loads), and the three composes in the
  Run timing first open.
Reports: `/private/tmp/claude-502/s/742984418384/scratchpad/T1303/` (before / after `tab-times` report + json).

## Owner
- [x] 2026-12-07 — While a new tab's colours load (menu shows in ~0.1 s, colours 0.2-0.7 s after): A keep today (new key
  with the new colours, the button busy meanwhile); B the new key shows at once while the map keeps the old colours for
  about 0.5 s; C the new key at once plus a thin loader line until the colours land. Default: A. → "B: key moves at once"
  (2026-12-07 23:04 MST). Next: pictures of B, web first, then build on both engines.

## Lane b012/3 B, 2026-12-07 (web half built)
B on the web: `heldLook.ts` (`@app/ui`) now shows the newest key at once; `drawn !== want` (the pressed button busy, W46) still waits
for the map's word. The T566 pin (`heldLook.test.ts`: "key stays old until the map draws") is rewritten to the T1303 B rule, citing the
owner's words; comments in `Shell.tsx` and `HeldKey.tsx` updated. Pictures (web, screen slowed 6x): scratchpad `T1303B/`. The phone
(Mapbox) shares this code path (Shell + store); still to check on `n1_pixel_mapbox`.
- [x] 2026-12-07 — B built on the web (pictures: key at once over the old colours, the button busy until they land). Build
  it the same on the phone? → "Yes, same on phone (Recommended)" (2026-12-07 23:25 MST).
