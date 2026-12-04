# T1061 — A Map opened through "Flows into" shows a blank band of about 120 px (Skeena)

Status: IN PROGRESS — built on feat/ui-sweep-emu; left (Claude): the T1401 PR. Cause: `useBarFloor` (T731) floors the Map bar at the height of the bar of the water it came from; Blind Slough (a river: the ▼ / ▲ steps row) floored Hayward Lake (a lake: no steps row, T1347) at the river's height, 186 px of blank bar above its content (the content stands on the bar's foot). Opening the Map tab again remounts the hook, which is why it cleared. Fix: the floor carries only between bars of the same shape (steps row or none; tidal apart): `useBarFloor(key, shape)`, `WaterMapView`. Test: `water/useBarFloor.test.tsx`. Emulator proof (build 176c14865, scenario `flows-into-band`): Stave Lake -> Blind Slough -> Hayward Lake keeps the lake's bar at its fresh height (bar 765 px, gap 20 px, as opened fresh); picture `.playwright-mcp/sweep/emu/t1061-fixed-hayward-via-flows-into.png`.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1061 | A Map opened through "Flows into" shows a blank band of about 120 px (Skeena) | IN PROGRESS — built on feat/ui-sweep-emu | | the T1401 PR |

Source: the 0.9.0 device pass, emulator-5554, 2026-11-24 (the 0.9.0 chat). Seen on the Skeena River's Map opened from a tributary's "Flows into" (T1023).

## Work
1. Reproduce on the emulator; find which inset or sheet height the Map keeps from the water it came from.
2. Fix on the one load path (`one-load-path-per-screen`): the same Map whatever the way in.

## Acceptance
before/after emulator shots; a layout test on the entry path.

Severity: low (cosmetic). Release: 0.9.1 (a 0.9.0 device-pass bug, roadmap row 2). Model: Sonnet. Size: S. Owner: no.
