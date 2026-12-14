# T1567 — Store shots for Google Play, rebuilt for 0.12.0

Status: OPEN — the owner picks how the shots are made (web export, emulator, or a mix) and which scenes

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1567 | Store shots for Google Play, rebuilt for 0.12.0 | OPEN — waiting on the owner's pick (A-D) and scene list | | owner picks the way and the scenes; then build and hand him the 1080x1920 PNGs |

Source: the 0.12.0-rc.3 release chat, 2026-12-14. Related: T704 (the one command), T1072 (the set), T1131 (the
hand-started workflow), T1189 (12-cond-change retired), T1433 (phone = Mapbox only).

## What happened
On 2026-12-14 `scripts/heavy.sh store-shots 30 -- node app/tools/store-shots/run.mjs` on release/0.12.0 (052509e51)
FAILED; nothing was delivered. Failed scenes: 01-map, 04-salmon, 06-search, 14-split-map ("zoomOut: the map did not
widen by 2x"); 05-runs (no "Info" tab: the tab names changed); 07-saved-spot (no `spot-when`); 11-cond-chart (no
`chart-model-CLEVER`); 12-cond-change (retired, T1189); 15-split-rules (the river has 0 parts). Last green ~11-24.

## The open question (owner)
The tool shoots the WEB export (MapLibre, headless Chrome). The phone app is Mapbox only and has features the web
never gets (spots, corridors, Parking). So web shots no longer look like the Play app. Options: (A) fix the web
scenes; (B) shoot on the Android emulator, as store-video does; (C) a mix. And which scenes for 0.12.0 (satellite,
offline satellite saves, the download bar, stamp lines).

## Work
1. The owner's pick (A-D) and the scene list.
2. Build it; the run passes its checks; 7 (2-8) PNGs at 1080x1920.
3. Hand the PNGs to the owner. Nothing is uploaded to Play unless he says so. No pictures in git.

Severity: low (store listing). Model: Opus. Size: M. Owner: yes (the pick, and he looks at the set).
