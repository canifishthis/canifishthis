# T1505 round 3b: is it the place? Vancouver boxes, z10 up to 15 / 16 / 18 / 127

Phone: n1_pixel_mapbox (Mapbox SDK 11.33.0, @rnmapbox 10.3.19), test bed installed over (not erased), heavy.sh job p4-r3b, 2026-12-10.
Each range is its own TileStore region of the satellite style, saved to completion, measured, then deleted.

| Area (box) | z10-15 | z10-16 | z10-18 | z10-127 |
|---|---|---|---|---|
| Granville Island / False Creek (-123.1420,49.2660 to -123.1280,49.2750, about 1.0 x 1.0 km) | 6 packs, 74,096,670 B | 6 packs, 74,096,670 B | 6 packs, 74,096,670 B | 6 packs, 74,096,670 B |
| Fraser River, New Westminster (-122.9150,49.1950 to -122.8950,49.2070, about 1.5 x 1.3 km) | 2 packs, 23,000,150 B | 2 packs, 23,000,150 B | 2 packs, 23,000,150 B | 2 packs, 23,000,150 B |

All eight regions finished ("complete", every pack done). No range saved more than the z15 baseline, so no zoom above z15 came in.
This matches Chehalis in round 3 (16 packs, 184,213,351 B for every range).

## The imagery is there online

Picture: `T1505-r3b-online-tiles.png`. These are the same Mapbox satellite tiles at z15 to z19, fetched online at the centre of each box. Every request returned HTTP 200.

| Place | z15 | z16 | z17 | z18 | z19 |
|---|---|---|---|---|---|
| Granville Island | 92,112 B | 103,178 B | 82,494 B | 57,559 B | 42,954 B |
| New Westminster | 44,264 B | 46,368 B | 6,164 B | 8,448 B | 10,061 B |

At Granville Island you can see cars at z18 and z19. At New Westminster the z17 to z19 tiles at the centre are mostly flat river water, which is why they are small.

## Verdict

The cause is not the place. Sharp z16 to z19 imagery exists online in Vancouver, but an offline save of it stops at z15 whatever maxZoom is set. This fits the SDK's tile batches: satellite uses 512 px tiles, so its last batch tops out at z15.
Sharpest stays "Cannot be saved yet", and the T1505 A picture is unchanged.

## Not verified

- After the session, I did not list the phone's packs again. The code deletes each region before it logs `probeDone`, and the run also cleared the round-3 region it had kept (`probe-*`).
- I did not check offline whether the map draws z16 or more from a saved region. The preview map does not read saved regions (round 3).
