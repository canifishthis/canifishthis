# T1451 — Android: the More → Help screen never goes idle, so uiautomator cannot read it

Status: OPEN — filed 2026-12-06 for 0.12.0 (T1411); left (Claude): find what keeps Help busy, fix or fall back

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1451 | Android: the More → Help screen never goes idle, so uiautomator cannot read it | OPEN | — | find the cause on main; fix or a Maestro fallback |

Source: Claude, 2026-12-06, from the T1418 follow-up (#661) runs on n1_pixel_mapbox. The `largest-text` scenario's
"More: help" step fails with "uiautomator: could not get idle state" at 2x AND at the default size, in every run (a1,
a3, d3). The screenshot is taken and looks right (`t1418-a3-android/T1418-a3-29-more-help.png`, not kept). #661 does
not touch Help; not yet checked on main.

## What to do
- Reproduce on main on n1_pixel_mapbox (install over only).
- Find what keeps Help busy (an animation or a timer that never stops, a looping indicator) and stop it once shown, or
  give the scenario a Maestro / screenshot fallback for that step.

## Done looks like
- `run.mjs largest-text` passes the "More: help" step on the Pixel at 2x and at the default size.
