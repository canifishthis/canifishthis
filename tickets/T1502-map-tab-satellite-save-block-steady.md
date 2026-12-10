# T1502 — The Map tab's satellite-save block keeps one shape and is easy to see

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1502 | the water's Map tab: one fixed satellite-save block, the same shape before and after a save, more obvious | OPEN | — | proposal pictures, owner pick, build |

Source: owner 2026-12-09, phone screenshot (0.12.0 Play internal, versionCode 52), verbatim: "The satellite UI here
is a bit clunky. Changes shape and content after downloading something. It should be more set and have less
variation also more obvious".

What the screenshot shows (Android, Chehalis River → Map, after a save): under the map, "Show all 3 parts", then a
line "✓ Satellite saved: From 6 km to 17 km" and an outlined button "Choose another part", then the part's name and
the Lowest part / Upstream / Show regulations buttons. Before a save the same place holds a different control (the
save entry), so the block changes shape and words when a download finishes. The saved state is a small line that is
easy to miss.

What to do:
1. One block, one size, in every state (nothing saved, saving with progress, saved, failed): the same frame, title
   and button place; only its words and one icon change. Placed where it reads as the satellite control (near the map).
2. More obvious: a clear title ("Satellite offline"), the saved part named, the size, one main button (Save / Save
   another part), a way to delete. Plain words for ESL readers.
3. Pictures first (owner 12-05: web first does not apply, corridors are phone only): 2-3 looks as whole options A-D
   on the phone. Rides with T1500 (the rings) and T1501 (the Layers card): one satellite flow.
