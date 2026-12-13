# T1533 — The map key's info works on Facts and Conditions

Status: IN PROGRESS — left (Claude): phone pictures of the map key and credits spots on Facts, Conditions and Rules, on rc.3; merge is done; merged #839 #852

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1533 | the info in the map keys is still broken on Facts and Conditions | IN PROGRESS | fix/T1532-map-credits-key | Claude: phone pictures of the map key and credits spots on Facts, Conditions and Rules, on rc.3; merge is done |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "info in the map keys still are broken for facts and conditions."

What to do: reproduce on `n1_pixel_mapbox` and the web (open each map's key, press each info / row); write down
what is broken (ask the owner for a picture if it does not show); fix it in the shared `MapKey.tsx` path so every
map tab gets it; a test that each key's info opens. May fold into T1534 if that redesign replaces the key.

## What was broken, and the fix (fix/T1532-map-credits-key)
Reproduced 2026-12-11 on the web (390) and `n1_pixel_b` (Mapbox, 360 dp): Runs and Conditions cards hold swatches with no words; Depth a word per line, spilling over the switch. The key card is as wide as its rows (no set width). Facts
and Conditions keys are built from `LegendRow`, whose words had `flex: 1` (a zero basis): Yoga measured them at width 0, so on the phone
each word went on its own line and the card came out shorter than its rows (T1498's picture). The Rules key uses `LegendRows`, never
zero-based, which is why only Facts and Conditions broke. The depth ramp's 13 numbers sat in zero-based cells too and ran together
("120150200+m", web and phone). Fix, in the shared parts: `LegendRow`'s words take their own width and wrap at the card's edge; the ramp's
numbers stand on two lines, every other step on each, each with two cells of room (`DepthBandKey`). Test: `T1533.key-words.test.tsx`
(every key opens from its chip, words whole, no zero-based word; fails on the old code).
