# T1531 — Save satellite for a long river section frames the section, its previews load, Download turns on

Status: IN PROGRESS — 0.12.1. Built (PR fix/T1531-satellite-save): the window works on the open part of a long water.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1531 | Fraser (BC Hydro tail race → Seton River): the save sheet frames the whole Fraser at 50 km, previews never fill, Download stays off | IN PROGRESS | — | review, phone pictures, owner's answers on the new words |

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
or is not drawn in 15 s says so and is reported (`LivePicture`).

## Open for the owner (built with the stated default)
- The new words "This part: 0 km to N km" and "Finding the river on the map…".
- Item 3 (a part too long for one save: drag the save box) is not built: a part read alone stays far under the limit.
