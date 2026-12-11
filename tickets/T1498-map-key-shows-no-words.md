# T1498 — Every map key draws right: its words, inside its box, not over the switch or the tab bar

Status: IN PROGRESS — left (Claude): second-agent review of the L2 PR (branch feat/T1497-map-chrome-picks), then merge and the phone pictures on the internal rc

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1498 | map keys on every tab: words shown, one row per item, the box holds its items, nothing over the switch | IN PROGRESS — L2 feat/T1497-map-chrome-picks | feat/T1497-map-chrome-picks | review, merge, phone pictures on the internal rc |

**Built (0.12.1 sweep, lane L2):** Built in the same PR: Key button B (three bars in the colours of the map shown now: Rules, Salmon, Flow, Level, Temp, Change, Runs, Depth); the word "Key" in ink beside them from a 360 px window up, bars only under it. The key card's layout bugs (words cut, box short of its items) are not in this PR.

Source: owner 2026-12-09, on two phone screenshots of 0.12.0 Play internal (versionCode 52), verbatim:
- Conditions: "This is for 0.12.1 too along with no text on keys." Read as a bug: the Conditions key (Change mode,
  Harrison River) at the bottom left holds only a blue square, with no words.
- Facts: "Keys are bad in facts tab too. Not just condition also look here this is super buggy".

What the Facts screenshot shows (Android, Depth mode, Chehalis/Harrison area):
- The key box is narrow, so each label wraps a word per line ("Depth / lines", "No / depth / lines", "Depth / line,
  in / metres", "Every / 10 m").
- The box is shorter than its items: "Not charted" and "Depth chart goes past the dotted shore line" (a word per
  line) run out of the box, down over the mode switch (menu, Runs, Depth), the map and the bottom tab bar.
- A stray letter ("R") shows behind the switch, and map text ("000", a "+") shows through the overflow.

Owner 2026-12-09, later, verbatim: "The key symbol for each map tab should say key next to the color symbol. Also
maybe color symbol should use colors of current map showing to be more obvious." (The key's button, `MapKeyChip` in
`ui-native/src/shell/MapKey.tsx`: today a colour square alone, e.g. one blue square on Conditions and Facts.)

What to do:
1. Reproduce both on the phone (kept `n1_pixel_mapbox`) and on the web, every tab and mode with a key (Rules,
   Conditions: Flow, Level, Temp, Change; Facts: Runs, Depth; Map).
2. One key layout for all of them (W46: one path): a width that fits its longest label on one or two lines, a box
   that grows to hold every item or scrolls inside itself, never drawn over the switch or the tab bar. A failed read
   shows and reports (never an empty key). At the largest text size too (T1418).
3. The key's button on every map tab: the word "Key" beside its symbol, and the symbol drawn in the colours the map
   shows now (e.g. Game fish yellow/blue, Salmon its colours, Flow its scale, Depth its blues), changing with the mode.
   Options built in the app per AGENTS 34d (2-4, A-D, web first).
4. A test per key: words present, every item inside the box, the box clear of the switch; before/after pictures as
   options A-D if the look changes (web first). Rides with T1497 (the credits row under the key and switch).

## Owner
- [x] 2026-12-10 — Key button (Q2, Today / A today's bars / B bars in the map's colours / C colour squares, with the word "Key") → "could we do B but when screen is small remove the words key (also i dont like purple text)". B, and on a small screen the word "Key" drops (bars only). "No purple text": its reach is asked back in round 2.
- [x] 2026-12-10 — "No purple text" (Q10: A ink + underline / B teal / C bold ink, 102 places) → "purple text is sometimes okay i just didnt like for key". Accent text stays app-wide; only the Key button's word is not purple.
