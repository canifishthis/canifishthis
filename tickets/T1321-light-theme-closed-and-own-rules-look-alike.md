# T1321 — Light theme: Closed and Own rules look too much alike on the map
Status: DROPPED — owner 2026-11-30: leave the colours

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1321 | Light theme: Closed and Own rules look too much alike on the map | DROPPED | — | — |

Owner 2026-11-29 (Play Internal build 45): "In light mode closed vs own rules has a very similar appearance we might want to improve."
Not yet reproduced by an agent. Work: 1. pictures of the Rules map in the light theme where a closed water lies beside an own-rules water (line and lake fill, Trout & char and Salmon), with the two colours' contrast and their colour-blind simulations measured. 2. 2 to 4 options to the owner: a different hue or lightness for one of them in light only, or a second cue (dash, pattern, edge) so colour is not the only difference. 3. tokens only (the palette files), the key and the card's bars follow, the other two themes unchanged unless he picks so.
Acceptance: the pair passes the palette's own distance check in light and under the colour-blind simulations; the owner picked the option.
Depends: none (goes with T1307's colours). Size: S. Owner: picks the colours. Default: n/a.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Measured: closed #8F0006 vs own #D08404, distance 52 (deutan 40, tritan 38). Tried violet #7A3FB0/#5A2D91/#4B1F7A: fails `water-status-cvd` (vs no_access, halo, place, base). Yellow #E8B800: 1.9:1 on white, under the 3:1 floor. Owner chose to leave it.
