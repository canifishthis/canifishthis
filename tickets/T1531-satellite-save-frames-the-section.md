# T1531 — Save satellite for a long river section frames the section, its previews load, Download turns on

Status: DONE — ab2d5195f 1bb347a40 — the window works on the open part of a long water; every look answered by the owner 12-11; Pixel pictures in the ticket; merged (#835 #837)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1531 | Fraser (BC Hydro tail race → Seton River): the save sheet frames the whole Fraser at 50 km, previews never fill, Download stays off | DONE | ab2d5195f 1bb347a40 | — |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "when tryiong to download section along the fraser it takes FOREVER to load the standard or close up
view. (almost seems like it never loads i am not sure) also no way to move items on it it is like because zoom is
too far out to view whole river?" Picture: `T1531-files/fraser-save.png`.

What the picture shows: the section is "From BC Hydro's tail race outflow channel to Seton River confluence" (by
Lillooet), but the map is at 50 km showing McGregor and Bowron Rivers on the upper Fraser, hundreds of km away. The
Standard and Close-up previews are empty grey; Download is dimmed.

What to do:
1. Find what the save frames: the section's own line, or the whole named river (likely the whole Fraser). Frame
   the section.
2. The previews fill or say why not within a few seconds; a preview that fails shows and reports (W46).
3. A section too long for one save: say so in plain words and let the angler pan/drag the save box (T1500 rings).
4. Proof: Fraser at Lillooet, a short creek and a lake on `n1_pixel_mapbox` and the web; a test on the framing.

## Cause and fix (2026-12-11)
The window read and framed the WHOLE water whatever part was open (`WaterMapView` handed `wholeBounds` and every section):
on the Fraser (about 1,400 km) the map framed the river's middle (McGregor, Bowron) and the read of the whole river's
lines at the archive's top zoom did not end on a phone, so no picture spot, no size, Download off. Now a water of several
parts saves the open part (`@app/core/corridor-save` `corridorScope`): only its sections are read, its box is framed, its
km run from the part's lower end ("This part: 0 km to 25 km"). A water of one part (a creek, a lake) is as before.
W46: each picture's place says "Finding the river on the map…" or why it could not be read; a live picture that errors
or is not drawn in 30 s says so and is reported (`LivePicture`); with no connection each picture says so at once (Android's engine gives no sign of a tile that never came: idle never came for the standard picture online, and came for the close-up offline, runs 11 and r3-2).

Phone runs 6-10 (n1_pixel_mapbox) found two more. The lowest part was read over the whole river's box ("25 of 34 sections
were not in the atlas tiles read"): now its own box (`lowBox`). The binding never sends `onDidFinishRenderingMapFully`,
so drawn pictures were called failed: now map idle or a full frame. Pictures (run 10): `T1531-fraser-window.jpg` (the
part framed, "This part: 0 km to 1.2 km", sizes, Download on), `T1501-layers-sheet.jpg` (Corridors chosen on a water's
Map tab, the "Save <water> for offline" button under the choices) (the rest of the run's pictures stay in the test bed's output, under the picture budget).

Review fixes: the picture's camera centre is one array per spot (a new one each render set the camera again, so a map
might never come to rest); the lowest part open with no mouth placed runs its km away from the next part up.

Why the Fraser pictures look flat tan: they DID load (the standard picture's map went idle at -121.92687, 50.68180).
That spot is on the river line, mid-channel; at the pictures' zoom (16) the square is about 180 m across, and the Fraser
there is wider than that and brown with silt (a same-spot Satellite shot of the main map, run 10).
So both pictures show only water. A creek's spot shows banks and trees.

## Open for the owner
Answered 2026-12-11: see `## Owner`. Item 3 (a part too long for one save: drag a box) is not built: a part read
alone stays far under the limit; it needs a box tool on the window map, a read inside it, and new words.

## Owner

- [x] 2026-12-11 — The pictures' spot on a wide river: today mid-river at z16 (all water on the Fraser at Lillooet);
  options bank / fit / an app-picked spot were dropped (no river polygon in our atlas there; `Q2-preview-spot.jpg`)
  → "Leave it as is". Keep mid-river; no ticket.
- [x] 2026-12-11 — The words "This part: 0 km to N km" (`Q3-words.jpg`): keep? → "Yes, keep (Recommended)". As built.
