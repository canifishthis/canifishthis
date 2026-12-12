# T1540 — Layers: save satellite for any creek in view, not only the open water

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1540 | Layers: the save row lets you pick any creek or river in the map's view, on the browse map too | OPEN | — | options built in the app (AGENTS 34d), owner picks, build |

Owner 2026-12-11, on the T1501 Layers picture (browse map has no save row; a water's Map tab has "Save Mashiter
Creek for offline"), verbatim: "Should be able to select different creeks in the fov here... Idk how tho".
His marked-up picture: `T1540-files/owner-note.jpg`.

## Ask
From Layers, save satellite for a creek or river in the map's field of view, on the browse map and on a water's Map
tab, not only the water that is open. He does not know how it should work: build 2-4 whole options in the app (phone,
Mapbox; corridors never on the web), shot from the real screen, recommended first, Today for comparison. Ideas to try:
- a list of the waters in view (nearest the centre first) under the choices, tap one to open its save window;
- a "pick on the map" step: the sheet closes, a hint asks to tap a river, the tap opens its save window;
- the open water's row first, then "Other waters in view" opening the list.
Words in core `*_WORDS` with whole-string tests; never-cut labels. Builds on T1501/T1531 (#837) and its LayersSheet.

## Owner
