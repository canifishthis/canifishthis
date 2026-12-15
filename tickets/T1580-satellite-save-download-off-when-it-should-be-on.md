# T1580 — The satellite-save Download button is off when the save is fine

Status: OPEN — rc.4; left (Claude): find what turns Download off while the sizes load, fix, proof

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1580 | Satellite-save Download off when the save is fine | OPEN | | rc.4: cause, fix, proof |

Source: owner 2026-12-14, five phone screenshots in order (rc.3 build, Bridge Creek, 8:31–8:34): "The download button
is glitchy and is disabled even when it is okay. Look at sequence of images for it (look at the amount of river
selected and whether download is allowed)"
1. 8:31, 28–137 km (109 km of 137), no sizes shown yet: Download greyed.
2. 8:33, a shorter section, "Satellite space after this save: 2% used": Download greyed.
3. 8:33, a shorter section again, Close-up about 165.0 MB, Free after 35.5 GB: Download on.
4. 8:34, Close-up about 213.4 MB: Download on.
5. 8:34, Close-up about 231.9 MB: Download on.
Every one of these fits easily (35.5 GB free), so Download should be on in all five.

## Work
Find why Download stays off (most likely while the size estimate is loading, or on the "% used" bar's state) and make
it follow one rule: on when the section fits. T1531 last set "Download turns on". Phone (Mapbox).
