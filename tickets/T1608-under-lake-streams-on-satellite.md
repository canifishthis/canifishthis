# T1608 — Satellite and corridors: a stream under a lake draws as a normal stream, not the faint grey dotted line

Status: OPEN — 1.0.1 (owner 2026-12-16; a look bug, inside the T1606 scope)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1608 | Satellite and corridors: a stream under a lake draws as a normal stream, not the faint grey dotted line | OPEN — 1.0.1 | — | find why the under-lake look is lost on satellite / corridors; one paint path for every ground; test; pictures |

Source: owner 2026-12-16, verbatim: "under lake streams in satellite/corridor should still be faint grey dot instead of
same look as normal streams i think (like in other layers)".

## Work
1. On the Map and the light / dark grounds, the stream line under a lake is the under-lake route: faint, grey, dotted
   (`app/packages/map/src/paint.ts` ~230: `width.underlake` 0.5 → 1.5 px at `opacity.route`, `dash.route`). On satellite
   and on the corridors ground it draws as a normal stream. Find where satellite and corridors swap or skip that layer
   (the satellite colour swaps in `paint.ts`, `runtime-style.ts`, the corridors ground).
2. The same under-lake look on every ground, both maps (web MapLibre, phone Mapbox: AGENTS 34c), from one paint path
   (owner rule: one colouring path); a test pins it per ground.
3. Pictures before and after from the real app (ui-change skill), one lake on satellite and on corridors.

## Acceptance
A stream under a lake is the faint grey dotted line on every ground, both maps; a test fails if a ground loses it.

Depends: none. Size: S. Owner: a look at the pictures. Default: the other grounds' under-lake look as it is.
