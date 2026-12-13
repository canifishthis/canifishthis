# T1555 — The Facts map's key card is small: small icons, tight rows, never over the marks

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1555 | Facts tab map: the open key card ("boat launch / may be private") uses small icons and tight rows, like the browse map's key | OPEN | this PR | built (PR open): key icons 0.7 of the map's, one cell width, no overlap; phone shots left |

Source: owner 2026-12-13 (rc.2, internal, Pixel, Osoyoos Lake Facts tab), verbatim: "Another UI bug here the legend should be
smaller icons etc."

What is wrong: on the Facts tab's small map the open key card draws the boat-launch icon about 2x the map's own mark, the
"may be private" row's icon overlaps its words ("m⚓ay be private"), and the card covers a third of the map, over the launches
it explains. The browse map's key (T1202 floating Map key) is the look to match: icon at the size the map draws it, one line per
row, card no wider than its words.

Where: the key rows come from `core/src/infoAccess.ts` and `map/src/access-icons.ts` (the "may be private" variant with the "?"
disc); find the Facts-map key component in ui-native (and the web Info map) and use the shared `LegendRow` / `Swatch` sizes.

Proof: phone 360 at text 1.0 and 1.3, web 1280, Facts tab of a lake with a public and a may-be-private launch (Osoyoos), light /
dark; the card leaves the launches it names in view. A new look beyond "match the browse key" is a proposal (AGENTS 34d).
