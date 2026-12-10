# T1498 — The map key shows its words (the Conditions key drew a box with one colour and no text)

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1498 | the map key draws its words in every mode; the Conditions key showed one blue square and no text | OPEN | — | all |

Source: owner 2026-12-09, verbatim: "This is for 0.12.1 too along with no text on keys." Read as a bug report: on
his screenshot of the Conditions map (Change mode, Harrison River, 0.12.0 Play internal, versionCode 52) the key box
at the bottom left holds only a blue square, with no words. If he meant something else (keys made without words on
purpose), his correction replaces this reading.

What to do:
1. Reproduce on the phone (kept `n1_pixel_mapbox`, Conditions, Change mode, this water) and on the web; find why
   the key's words are missing (a failed read must show and report, W46: never an empty key).
2. A test that each mode's key (Flow, Level, Temp, Change; Rules' keys too) draws its words; before/after pictures.
