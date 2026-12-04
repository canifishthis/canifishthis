# T1364 — Info tab has no "Report a problem", and the "may be private" colour is too close to ordinary docks

Status: DONE — part 1 3fe0512ce (#534); part 2 feea8e001, 0bf5d1d24, c2789b205 (#577).

Release: NEXT update, not the 0.11.0 patch (owner 2026-12-02, asked in the 0.11.0 patch chat; the patch carries only T1361's fix).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1364 | Info tab: add Report a problem; make "may be private" look different from docks | DONE | 3fe0512ce (#534), feea8e001, 0bf5d1d24, c2789b205 (#577) | — |

Source: staging report a00948e832cbba36 (2026-12-02 08:34 UTC, Powell Lake `wbk:329566910`, zoom 8.4, Android 37), a feature report with two asks:
"No report a problem on info tab. Also may be private is way to similar in color to normal docks etc ...".

## Work
1. **Report a problem on the Info tab.** The Rules and Conditions views have the link (T979 / T1197 context: screen, water, part). Give Info the same link with
   the Info tab named in the report's context (`screen`/`tab`) so a report says which tab it came from. One load path (the same menu function).
2. **"May be private" colour.** On the Info map the possibly-private launches (T1354) are drawn in a colour the owner finds too like the ordinary
   docks and launches. Show 2-3 colour/shape options on light, dark and the satellite look as pictures, then ONE question as whole options (owner rule:
   a design decision is whole options on one sheet); the pick must still pass the contrast checks and not rely on colour alone (a different shape or
   outline).
## Owner
- [x] 2026-12-02 — Pick how "may be private" launches look different from plain docks (colour AND shape or outline, not colour alone): options as pictures come with the ticket's part 2; nothing about the colour was changed yet.
  Answered 2026-12-04 (T1401 batch 4c, pictures): "A: solid, dark (Recommended)": marks are 26 px solid icons with no
  box; a launch that may be private is the same icon in brown with a small "?" (shape and colour).
## Acceptance
The Info tab opens the report form with its own context; a possibly-private launch is told apart from a plain one at a glance on every theme, with and
without colour.
