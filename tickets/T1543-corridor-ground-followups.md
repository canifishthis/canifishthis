# T1543 — Corridors ground (T1541): the small gaps left after it ships

Status: OPEN — not started; 0.12.2 or later

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1543 | T1541 follow-ups: z11 edge line, runway lines, style size, the pictures not yet shot | OPEN | — | all |

Release: next release
Affects: mobile app

Source: T1541 (#846) as built, its lane report and the review of 2026-12-12. The owner said ship T1541 as built
("Yes, ship it (Recommended)", 2026-12-12); these gaps were named in that question as a follow-up.

## Ask
- At z11 a faint line shows at the satellite area's edge, where the copied z12 shapes meet the basemap's own z11
  shapes. Remove it, or show it is not seen at normal use.
- The basemap's runway and taxiway lines are not copied outside the outline. Copy them like the other ground layers.
- The style carries the copied shapes, so with a long river saved the style JSON is bigger on every style swap. Time a
  swap on the phone with the Squamish River saved (5891 shapes); if it is slow, move the shapes out of the style.
- Pictures not shot for T1541: dark mode, cvd, phone 320 and 390, text 1.15 and 1.3, iOS (n1_iphone_mapbox), the coast
  in airplane mode. Shoot them; fix what is wrong.
- Fixes 1 and 2 of the review (per-corridor tile budget, a cut that throws) are covered by tests only: one phone run over
  the budget.

## Owner
