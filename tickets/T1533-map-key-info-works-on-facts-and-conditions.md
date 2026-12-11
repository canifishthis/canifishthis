# T1533 — The map key's info works on Facts and Conditions

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1533 | the info in the map keys is still broken on Facts and Conditions | OPEN | — | reproduce, fix |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "info in the map keys still are broken for facts and conditions."

What to do: reproduce on `n1_pixel_mapbox` and the web (open each map's key, press each info / row); write down
what is broken (ask the owner for a picture if it does not show); fix it in the shared `MapKey.tsx` path so every
map tab gets it; a test that each key's info opens. May fold into T1534 if that redesign replaces the key.
