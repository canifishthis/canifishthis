# T1825 — Four small things on the maps that said nothing, or stayed too long

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1825 | Map switches, marks and a red line that misled | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt r13-layers-2, r13-layers-4, r14-paint-2 and r12-fail-3, 2026-12-23.

## What was wrong and what changes
- **Private land.** The switch was on and the key named it, but the map draws private land only from zoom 11 in. The switch now ends with
  "Zoom in to see it.", and the key says "Private land: zoom in to see it" until the map is close enough (`PRIVATE_LAND_Z`).
- **Switches on a water's own page.** The small map on Facts listed Private land and Fish obstacles and drew neither. A water's own maps (the
  small one, and its Map tab) now offer the ground alone: Map, Satellite and, on a phone, Corridors. The Map tab draws no private land or
  obstacle marks (`groundGroups`). The big map keeps every switch, and your spots stay on the Map tab as they are on the big map.
- **The dash.** A river with a reading but no usual range is drawn with a dash, over a solid line of the same grey, so nobody saw it. The
  solid line is now hidden where the dash is (`splitStream`).
- **The red line.** "Part of this map could not be drawn. That is a fault, not missing data." stayed after the missing piece had come. It now
  goes when the map is whole again (`onWhole`, `useMapFault`). Web only: the phone's map engine does not say what it asks for again.

## Owner
- [x] 2026-12-23 — Is each of these a bug? (findings page) isbug-r13-layers-2 "yes", isbug-r14-paint-2 "yes", isbug-r12-fail-3 "yes", no notes.
- [x] 2026-12-23 — isbug-r13-layers-4: "On the small map, show only the choice between Map and Satellite." "yes", "this should be true for the
  map tab too". Read as: the Map tab of a water's page has only that choice too.
- [x] 2026-12-23 — isbug-r13-layers-3: should a tap on an obstacle mark on a water's own Map say what it is? "no", "they shouldnt be tappable on
  the map card menu".
