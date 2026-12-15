# T1443 forest options, measured 2026-12-14

Source: the shipped basemap `basemap-48cccbd0ef77` (118,462,773 B, z12 top), re-encoded with only its `landuse`
wood/forest changed (scratch script; the shipped change is cut 8, `basemap_grid.WOOD_CUT`). MB = 10^6 bytes. A plain
re-encode reproduces 118.46 MB to the byte. Render gate: `app/tools/basemap-shots.mjs` against today, light, its seven
spots; "differs" = worst / mean share of a shot's pixels off by more than 24/255.

| variant | basemap MB | differs z12 | differs z14 | look |
|---|---|---|---|---|
| today | 118.46 | - | - | |
| wood off (the picture layer's basemap) | 66.63 | | | + forest picture z0-10 10.69 = 77.32 |
| + forest picture z0-11 | 66.63 + 29.36 = 95.99 | | | sharper picture; bigger than the vector cuts |
| simplify tol 6, area 64 | 93.65 | 4.2 / 2.5 | 5.0 / 2.8 | corners harder |
| tol 12, area 256 | 82.21 | 7.6 / 4.5 | 9.2 / 5.1 | angular shards |
| tol 20, area 1024 | 77.78 | 11.1 / 6.8 | 15.4 / 7.0 | shards, spikes |
| z12 only, tol 8 / tol 12 | 99.10 / 94.78 | | | |
| picture z0-10 + vector z11-12 at tol 6 / 12 | 86.99 / 78.20 (+10.69) | | | |
| tol 6, area 512 (look A, B) | 88.05 | ~7 worst | | straighter edges; clearings fill in |
| **tol 2.5, area 2048 (look E, shipped)** | **89.73** | **~7.8 worst** | | **edges as the lower zooms'; clearings and woodlots under ~8 ha (z12) go** |
| tol 2.5, area 512 | 96.03 | | | |
| tol 0, area 2048 (no vertex moved) | 96.11 | | | |

E with the real code (`requantize_archive(..., wood=WOOD_CUT)` over the shipped file): 89.72 MB.

The 34d pictures (web, the app's own map; Revelstoke z12/z14, Burns Lake z11/z14, Squamish z14; light and dark;
Today | A simplified vector | B simplified, deeper green | C picture layer | D picture, deeper green) were shown in the
chat, not kept in git. The phone round was stopped once the owner picked a build-only option.
