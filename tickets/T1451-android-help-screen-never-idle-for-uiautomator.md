# T1451 — Android: the More → Help screen never goes idle, so uiautomator cannot read it

Status: IN PROGRESS — filed 2026-12-06 for 0.12.0 (T1411); left (Claude): the PR's checks, then the merge queue

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1451 | Android: the More → Help screen never goes idle, so uiautomator cannot read it | IN PROGRESS | cb5742558, dbfc5ea26 | PR checks + merge |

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

## Cause (Claude, 2026-12-06)
Help draws the sync icon's states as examples (`HelpPage` → `SyncGlyph`); its "Checking" example is the app's one
spinner (`LoadingState` → `FishSpinner`), which turns for as long as it is shown (owner 2026-11-17: the fish swims
whatever Reduce Motion says). Each frame changes a view's transform, which sends accessibility events, so
uiautomator's wait for idle never ends. Reproduced on main's build (n1_pixel_mapbox, default size): "More: help"
failed on both pictures (the top and one screen down).

## Fix: the test reads it another way; Help is unchanged
Help's look is not touched (a still spinner there would change how Help looks: an owner call, not asked).
- `lib/screen.mjs` `look(d, { busyOk: true })`: after uiautomator's five tries end in "could not get idle state", the
  screen is read through `maestro hierarchy` (`lib/device.mjs` `hierarchy()`), turned into the same nodes by
  `parseHierarchy`, and the log says `[screen] ... read through maestro hierarchy (N nodes)`. Any other dump error, or
  Maestro failing too, still fails the step and names the cause. Only `largest-text` asks for it.
- `hierarchy()` passes `--platform android`: with another lane's iOS simulator booted, Maestro refused "Multiple devices
  connected" (that is why the first try at the default size failed).
- Test, no device: `app/tools/testbed-screen-busy.test.ts`.

## Proof on n1_pixel_mapbox (install over; 22:24-22:44)
- `largest-text` with `LARGEST_ONLY=more`: every step passes at font 1.0 (density x1) and at font 2.0 (density x1.1),
  "More: help" included, both of its pictures read through Maestro (81 and 85 nodes). The iOS simulator was booted.
- The two readers on one idle screen (More): the app's 85 labelled nodes are the same (id, text, desc, box). Maestro
  adds the system bars' nodes; uiautomator adds rows scrolled out of view (an upside-down box, which `shown` drops).
