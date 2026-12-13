# T1548 — The Corridors layer draws the streams as the Satellite layer does

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1548 | Corridors layer: the stream lines use the Satellite layer's look (T923: darker hue, thicker, light casing) so streams read on the saved satellite when zoomed in | OPEN | — | build both looks' proof; phone (corridors are phone-only) |

Source: owner 2026-12-13 ~02:30 UTC (rc.2, internal), verbatim: "one bug in current rc the corridor layer should have the same
stream lines as satellite so when you zoom in you can see the streams better."

What is wrong: the Corridors layer keeps the map's ground as "map" (`@app/core` `basemapInUse`;
`packages/map/src/native/corridorStyle.ts`), so the water lines take the drawn-map paint. Over the saved satellite inside a
corridor they are the thin map lines, not the satellite variant (`layers.source.json` `satellite` blocks, T923: own hue
darker, 2.5-3.5 px, light casing).

What to build: in the Corridors layer the stream (and lake edge, if the satellite variant has one) lines use the Satellite
layer's paint. Owner's words name the look exactly ("same stream lines as satellite"), so no proposal: the Satellite layer's
paint as it is. Open: inside the corridors only, or everywhere on the Corridors layer? Default: everywhere on that layer (one
style switch, the owner's words); ask with pictures if the outside-the-ring map looks wrong.

Proof: n1_pixel_mapbox and n1_iphone_mapbox, a saved corridor zoomed in (z14-16), Corridors vs Satellite vs today; light, dark, cvd.
