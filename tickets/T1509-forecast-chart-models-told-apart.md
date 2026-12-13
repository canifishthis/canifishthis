# T1509 — The flow forecast chart tells CLEVER and COFFEE apart at a glance

Status: IN PROGRESS — left (Claude): device pictures of the forecast chart's model lines and key, on rc.3; merged #802 #803 #814

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1509 | the forecast chart: each model's line drawn differently, named on the chart, its key matching | IN PROGRESS | PR #814 | Claude: device pictures of the forecast chart's model lines and key, on rc.3 |

Source: owner 2026-12-09, phone screenshot of Stave River → Conditions → Flow, 72 h (0.12.0 Play internal,
versionCode 52), verbatim: "Legend to chart makes it no obvious when ch is which on this graph".

What the screenshot shows (Android): three lines on a log scale (0.1x to 4x): a thick cyan "CLEVER and COFFEE
together" (it stops at Sun, then goes on alone as CLEVER), and two thin grey lines, CLEVER and COFFEE, drawn the SAME
way (same colour, same weight, both solid). The key below repeats that: "— CLEVER", "— COFFEE", identical marks. A
reader cannot tell the two grey lines apart. Above it, "Models: CLEVER rises to 8x (tomorrow) · COFFEE falls to 0.1x
(Sun)" and a note "COFFEE runs to Sun; after that, CLEVER alone."

What to do:
1. Each model its own mark (e.g. CLEVER dashed, COFFEE dotted, or two distinct greys/hues that pass colour-blind and
   dark-theme contrast), the key showing exactly the same marks.
2. Name each line on the chart at its end (direct labels) so the key is not needed to read it; the key stays.
3. The combined line's change at Sun (both models, then CLEVER alone) shown on the line itself, not only in the note.
4. Pictures as options A-D (phone and web: one chart path for both); the ui-change skill; a test that the two model
   marks differ and match their key entries. Plain words for ESL readers in the note.

## Owner
- [x] 2026-12-10 — Change chart model lines (Q20: A own colour and dash / B + names / C grey + names / D + who is behind) → "A: own colour and dash (Recommended)". A.
- [x] 2026-12-10 — Owner, after Q20: "in the model line tho when it becoems just a single model coffee+cleve becomes just clever then it should not have combined color". Where the best guess switches to one model, the bold line takes that model's own colour after the switch.

## Built (0.12.1 sweep, lane L3)
the Change chart's thin model lines wear each model's own colour and dash, the key matches (`ModelStroke`); the bold line's last piece takes the sole model's colour after the handover (core `changeChartLook.ts`).
