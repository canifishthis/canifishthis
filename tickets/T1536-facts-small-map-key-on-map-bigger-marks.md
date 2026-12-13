# T1536 — Facts small map: the key on the map not under it, bigger marks, river items named on the map

Status: IN REVIEW — owner: see ## Owner (check the Facts map key, marks and labels on rc.3); merged #835 #839 #852

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1536 | Facts map: legend under the map takes room → a key on the map; the marks are tiny; "Along the river" items named on the map when zoomed in; reorder the stream Facts | IN REVIEW | PR fix/T1532-map-credits-key | owner: check the Facts map key, marks and labels on rc.3 |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "also the small maps in Factys have a legend under the map this takes up a lot of space. ideally we should
have a key or on image legend for these instead to free up some screen space. in Facts small map the icons on the map
are TINYYY too. also for streams the Along the river what the labels refer to are far down the page so that map
doesnt really show the items well maybe when a user zooms in it says what it is too on the map? only when zoomed in a
ways also reorder the info ?"

What to do: options built in the app for (a) the key on the map (the shared `MapKeyChip`/`MapKeyCard`, likely
the same as T1534) in place of the legend under it, (b) the marks at a readable size, (c) "Along the river" items
labelled on the map past a zoom, (d) the stream Facts order with "Along the river" near the map. The owner picks.

## Built (A tuned, both engines)
- The key is on the map behind a Key button (`SmallMapKey`: `MapKeyChip` + `MapKeyCard`), lake and stream; the strip under the lake map is gone.
- The Key button stands just over the credits row (`smallKeyBottom`, `@app/map` chrome), so the Mapbox logo is never under it.
- Sizes (`info-marks.ts`): river numbers 1.2x (dot 13, text 16), lake access icons 2x, each number named beside it from zoom 13
  (`INFO_NAMES_FROM`) in 14 px ink on a 2.5 px paper halo (the base map's labels use 1.4).
- "Along the river" stands right under the map, before the tiles.
- Tests: `info-marks.test.ts`, `chrome.fold.test.ts`, `DepthMapAccess.test.tsx`, `InfoCard.test.tsx`.

## Owner
- [x] 2026-12-11 — Facts small map (Q2, phone 360 picture: A Key button + marks 1.5x + names from z13 + Along the river first / B key always open / C names z12, order as today / Today, branch `proposal/0121-r2`) → "(A) is good ish except now river icons too big but the lake icons are very small still?? make labels stand out a little better too". A, with: river marks smaller than 1.5x, lake marks bigger, labels stand out more; the Mapbox logo clear of the Key button. The tuned sizes come back as pictures.
- [x] 2026-12-11 — Re-check of A tuned (phone 360 picture: Today / A as picked / A tuned, river 1.2x, lake icons 2x, names 14 px heavier halo, Key above the logo) → "Yes, ship it (Recommended)". As built.
- [ ] 2026-12-13 — Check on rc.3: open a river's and a lake's Facts tab; the Key button, the mark sizes and the names on the map read right.
