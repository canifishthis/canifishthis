# T1378 — Satellite on every map: a switch on every tab's map and on the spot location picker, or back to the basemap

Status: OPEN — 0.12.0 (UI); ask the owner one whole-options question before building

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1378 | Satellite on every map (tabs and the spot location picker) | OPEN — 0.12.0 | — | list where satellite can be turned on and where it is stuck; one question to the owner; build |

Source: production report 7e481cb78639028b (2026-12-03 03:12 UTC, bug): "Need a way to toggle satellite on all tabs or
auto switch back to basemap if no way to toggle layers"; staging report 89103ae9bb4ca2c3 (2026-12-02 20:44 UTC), second
half: picking a spot on the map needs a satellite view when online, or when a corridor is downloaded.

## Work
1. List every map surface (Map, Conditions, Info, water map, the spot picker) and whether it has the layer switch; find
   how satellite stays on where no switch is.
2. Ask the owner as whole options: A the switch on every map; B satellite follows one app-wide choice, shown on each
   map; C maps with no switch always open on the basemap. Default: A.
3. The spot picker offers satellite online, or offline over a downloaded corridor.

## Acceptance
On every map surface the reader can see and change satellite; the spot picker shows satellite online; emulator shots.
Size: M. Owner: yes (the A/B/C pick).

## Owner
- [x] 2026-12-03 — Satellite on every map: A the layer switch on every map; B one app-wide satellite choice, shown on each map; C maps with no switch always open on the basemap. Default: A. → "Switch on every map (Recommended)" (2026-12-03)
