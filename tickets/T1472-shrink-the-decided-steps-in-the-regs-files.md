# T1472 — Shrink the "How this was decided" steps in the regs files

Status: OPEN — the next data build after 0.12.0 (owner 2026-12-09: "raise now, shrink later", RULINGS O11)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1472 | Shrink the "How this was decided" steps in the regs files | OPEN | — | all (Claude): steps by rule index, words once; gate back toward 3,600,000 |

Release: future
Affects: data

Source: the 0.12.0 data build, 2026-12-09. T883's `decided` on every fish answer about doubles each `regs-N` (+1.86 MB
gz over the nine; regs-6 303,491 → 552,938) and took the web's `first_tap_low` to 3,687,967 B, over its 3,600,000 gate.
The owner raised the gate to 3,950,000 for 0.12.0 (T883 ## Owner, RULINGS O11).

## Owner (2026-12-09)
- [x] 2026-12-09 — The 0.12.0 build is over the low-bandwidth first-tap gate → "A: raise gate (Recommended)" (2026-12-09)

## Work
Measured in the answers file: `decided` is 766 KB gz on the rows frames and 161 KB on the trout sheets. Each step
repeats its rule's words (`words`) and level text; carry the rule index and read the words and level from the rule once
(the app has the rule set), and drop steps a sheet already shows. Measure the gz delta per regs-N, keep the app's
sheet identical (golden pages), lower `first_tap_low` back with a measurement comment. Size: M.
