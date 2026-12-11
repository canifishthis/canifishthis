# T1531 — Save satellite for a long river section frames the section, its previews load, Download turns on

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1531 | Fraser (BC Hydro tail race → Seton River): the save sheet frames the whole Fraser at 50 km, previews never fill, Download stays off | OPEN | — | all |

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
