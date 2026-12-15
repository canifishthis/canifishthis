# T1587 owner-pick pictures (2026-12-15)

Pictures stay in the lane's scratchpad (no proof pictures in git, owner 12-13). This index lists them and the numbers.
Shot with the app's own composed map style (`runtimeStyle`, labels in) in headless MapLibre; web only, phone for h only.
Each MB is the whole file on top of what main ships now (forest E on main: basemap 89,720,185 B; atlas "today" =
name off, the #961 state, 143,737,657 B, since #961 is still open).

Folder: /private/tmp/claude-502/s/933146254675/scratchpad/t1587/pics/

| cut | file | MB (whole file) | what changes |
|---|---|---|---|
| a atlas buffer 40 -> 8 | a-atlas-buffer8.png (+ _a-seam-zoom.png) | -6.58 (143.74 -> 137.15) | flow arrows and mu labels move; a grey band along tile edges at z9 (dark worst, 1.85 % of the shot) |
| b atlas stream_name + mu 2048 grid | b-atlas-name-mu-grid2048.png | -2.80 (137.15 -> 134.36, on top of a) | stream labels move; Mamquam z11 labels 13 -> 12; lines 0.1-0.6 % of a shot differ |
| c basemap roads + boundaries z12 2048 | c-basemap-roads-2048-z16.png | -5.46 (89.72 -> 84.26) | road edges up to 1.5 m; worst 1.36 % at z16 |
| d basemap water under the atlas | d-basemap-water-under-atlas.png | B -2.04, C -3.80 | thin pale side-channel stubs go; at most 0.25 % of a shot |
| e atlas water z12 tolerance 1.5 | e-atlas-water-z12-tol15.png | -4.99 (143.74 -> 138.75; ticket est. 6.6) | lines straighter at z14-16 (bends flattened); 0.4 % at z16 |
| f basemap earth off | f-basemap-earth-off.png | A -8.23; B -7.45 (island names kept) | colour exact in light, dark, cvd; A loses island names |
| g basemap buffer 8 over forest E | g-basemap-buffer8-forest-edges.png | -3.51 (ticket est. 6.3, pre-E) | no seam in the picture: 564 of 576,000 px off by >3/255 at z14 |
| h glyphs, 10 ranges | h-glyphs-13-ranges.png | -8.7 on the phone, -4.68 download | web draws every script anyway; phone unverified for typed names |
| i coho loader snapped | i-coho-loader-snap.png | A -2.63, B -2.43 | linocut grain goes; shapes the same |
| j rule-book photos | j-rulebook-photos.png | A 1200 px q75 -1.38, B 1400 px q78 -0.66 | softer when zoomed |

Raw shots: scratchpad/t1587/shots/{h,f,g,c,e}-{today,cut}/ and shots/g-gate (the T280 gate, 14 shots, worst 0.000 %).
Side builds (deletable): data/generated/tiles-t1587-e (atlas, e), scratchpad/t1587/bm/{earth,earth_pts,buf8}.pmtiles.
Scripts: scratchpad/t1587/{bm_variant,e_build,shots_all,montage}.* and app/tools/_t1587-shots.mjs (uncommitted).
