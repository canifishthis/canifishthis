# T1397 — Depth units: metres or feet, one unit on the depth key

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1397 | Depth units: metres or feet, one unit on the depth key | OPEN | — | owner picks how the unit is chosen (a More setting, or a tap on the unit); then core conversion and words, then the key |

Release: NEXT update (moved out of T1372 item 15, 2026-12-03).

Source: T1372 item 15 (owner's list, 2026-12-02): "Depth legend (m over ft) is dense: metric or imperial by setting or a
tap on the unit." The GSD UI-SPEC review (T1395, 2026-12-03, section 6.12) found no units setting exists, so this is
`core` work (a stored setting, the conversion and the words), not a UI tweak.

## Work
1. The owner's pick (whole options, pictures): A. a More-tab setting "Depth units: Metres | Feet"; B. a tap on the unit
   in the key; C. both (two ways to one state). Recommended A (one way in, rule "one load path per screen").
2. `core`: the stored setting, the conversion and every depth word (whole-string tests, rule 33).
3. The depth key and the depth figures show the one unit; default metres.

## Acceptance
Key and figures in one unit; the setting survives a restart and works offline; pictures in both units, light and dark,
text scale 1 and 1.3; whole-string tests for the words.

Depends: T1395 (the key rows). Size: M. Owner: yes (how the unit is chosen). Default: metres only until he picks.

## Owner
- [x] 2026-12-03 — How the depth unit is chosen: a More setting, a tap on the unit, or both (default: a More setting).
  Answered 2026-12-04 (T1401, picture): "A: a More setting (Recommended)".
