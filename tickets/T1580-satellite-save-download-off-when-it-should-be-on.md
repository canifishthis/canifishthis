# T1580 — The satellite-save Download button is off when the save is fine

Status: DONE — 34867ba10; for rc.5

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1580 | Satellite-save Download off when the save is fine | DONE | 34867ba10 | — (owner tries Bridge Creek on rc.5) |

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

## Cause
Download was on only once the new stretch's size was worked out (`corridorSaveVM`: `est !== null`). Every ring move cleared
it, then 250 ms of rest plus the outline (a long stretch: a good part of a second on a phone) passed before it came back.
Shots 1 and 2 are that moment: no "This save" line, and the space card's only line "Satellite space after this save: 2% used"
(`corridorSpaceVM` with no size yet). It was never a fit problem.

## Fix (34867ba10, with T1579)
The last size and Download stay while the new size is worked out: Download follows one rule, on when the section fits
(off only for a known no-fit, nothing new to fetch, or a read that failed). Pressed before the new size is in, the outline
of the rings on screen is worked out then, and exactly that is saved, or, if it does not fit, not saved and the reason shown.
Test: `useCorridorSave.native.test.tsx` (review 7, T1580; mutation-checked). Emulator (`corridor-drag`, Bridge Creek):
Download on at 0.3 s, 1.5 s and 4 s after each of three drags, before and after (the emulator works the outline out faster
than the owner's phone); the after run kept the earlier sizes in view during the drag. Not run: iPhone.
