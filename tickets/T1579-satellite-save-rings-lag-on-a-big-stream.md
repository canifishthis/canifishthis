# T1579 — On a big stream, dragging the satellite-save rings lags

Status: OPEN — rc.4; left (Claude): reproduce on Bridge Creek, fix the drag (likely the preview pictures), proof

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1579 | Satellite-save rings lag on a big stream | OPEN | | rc.4: reproduce, fix, proof |

Source: owner 2026-12-14, phone screenshots (rc.3 build, 8:31–8:34) of Bridge Creek, Map tab, "Save satellite for
offline", 137 km water: "On a bigger stream like this photo sliding the slider to select section is very laggy or
something making it not really move that easily? Maybe needs to be denounced or something for the example images?"
("denounced" reads as "debounced".)

## Work
Reproduce on Bridge Creek. The ring should follow the finger smoothly; the Standard / Close-up preview pictures and the
size numbers should update only after the drag settles (debounce), not on every move. Check corridorSave
(app/packages/core/src/corridorSave.ts) for work done per move. Rings from T1500, frame from T1531. Phone (Mapbox).
