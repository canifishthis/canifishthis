# T1510 — The gauge map is the same small map as Facts and the map cards (one component), with a findable "you are here"

Status: IN PROGRESS — left (Claude): phone pictures of the small map (bigger "you are here", no +/-, credits), on rc.3; review and merge are done; merged #798 #816 #849

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1510 | one small-map component for the gauge map, Facts and the map cards; a larger "you are here"; no +/-; credits | IN PROGRESS | feat/T1497-map-chrome-picks | Claude: phone pictures of the small map (bigger "you are here", no +/-, credits), on rc.3; review and merge are done |

**Built (0.12.1 sweep, lane L2):** Built in the same PR: "you are here" is a pin on a ring (ring 19 px in the accent at 20 % with a 3 px edge, pin 1.45 x, words 14 px instead of 12), on both engines (the shared route-overlay style). The gauge map's "+"/"-" and its one-component unification are not in this PR.

Source: owner 2026-12-09, phone screenshot of Stave River → Conditions, the gauge map under "Alert me" (0.12.0 Play
internal, versionCode 52), verbatim: "You are here icon is tiny for this".

What the screenshot shows (Android): the river drawn cyan and pink with flow arrows; a small purple pin with the
words "you are here" on the line; a large "100%" gauge circle at the downstream end. The pin is much smaller than
the gauge circle and the arrows, so it is hard to find. Also on this map (owner rules, not his words tonight): "+"
and "-" zoom buttons (the map UI rule says no +/-: owner T367 11-04, T1202 11-26) and the Mapbox logo with no
printed credits line (T1497).

Owner 2026-12-09, later, verbatim: "The gauge map should use same map functions as the other small maps like in
facts or map cards right now it is different unify them ideally for 0.12.1".

Owner 2026-12-09, a third screenshot (Stave River → Facts, the fish-runs map), verbatim: "Small map here has +/-
buttons". That map draws "+" and "-" on the right, under the layers button: the same rule applies to it.

What to do:
0. ONE small-map component (W46: one path): the Conditions gauge map draws through the same component and functions
   as the Facts map (T1507) and the Map-tab card (the water's own map): the same camera fit, gestures, buttons (none
   of +/-), credits row (T1497), key (T1498) and marks. List what the gauge map does differently today and move each
   difference into the shared one or drop it.
1. The "you are here" pin at least as easy to see as the gauge circle: a larger pin with a ring or halo that reads
   on both the cyan and pink line and on the dark map; its words not overlapping the line. Same pin wherever this
   map is drawn (phone and web).
2. Remove the +/- buttons from this map (pinch zoom stays), or ask the owner if this map is an exception.
3. The printed credits line (T1497's row) on this map too.
4. Before/after pictures; the ui-change skill. Rides with T1497 and T1498 (map furniture).

## Owner
- [x] 2026-12-10 — You are here (Q4, Today / A big pin / B pin on a ring / C target mark) → "B: pin on a ring (Recommended)". B; words 12 → 14 px.

## Cloud lane, 2026-12-17 (B3)
Item 2 done: the gauge map (`DonorMap`) drew + / − on every window, against "definitely drop +/-" (T1212); it now takes
`zoomButtonsShown(useLayoutClass())` like the Facts map: none on a phone, kept on a tablet or desktop. Test:
`DonorMap.test.tsx`. Left: item 0 (one small-map component for the gauge map, Facts and the map card; today `DonorMap` and
`InfoPanels` both wrap `MiniMap` with their own props) and the pictures, on a phone (Mac).
