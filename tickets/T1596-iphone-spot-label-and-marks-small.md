# T1596 — iPhone: a saved spot on the map has no name label, and its mark and the P are small

Status: OPEN — found while shooting the App Store set (T1567); the owner wants it fixed before frame 6 is shot

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1596 | iPhone: a saved spot on the map has no name label, and its mark and the P are small | OPEN | | find why iPhone (Mapbox) draws the spot without its name and smaller than Android; fix; re-shoot T1567 frame 6 on iPhone |

Source: T1567 store shots, 2026-12-15. Scene `07-spot-map` (scenarios-ios/store-shots.mjs) on n1_iphone_mapbox: the
spot at Stamp Falls shows a small mark, no "Stamp Falls" label, and a small parking P. The same scene on the Android
emulator (Mapbox) shows the name label and larger marks.

## Owner (2026-12-15, verbatim answer)
- [x] 2026-12-15 — Frame 6 (spot + parking map) on iPhone: spot has no label, small marks. Fix first or ship as is? → "B: Fix first" (2026-12-15)

UI change: ui-change skill and AGENTS 34d apply (both engines; the fix should match the Android look, not a new look).

Severity: low-medium (anglers on iPhone cannot read their spot's name on the map). Model: Opus. Size: S-M. Owner: no
(match Android).
