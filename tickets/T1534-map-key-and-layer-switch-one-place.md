# T1534 — Every map: the key and the layer switch in the same place, along an edge, never floating

Status: OPEN — 0.12.1 (a new look: options for the owner first, AGENTS 34d)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1534 | one spot for the map key + the mode/layer switch on every map tab (Facts Runs/Depth, Conditions Flow/Level/Temp/Change, salmon/game fish); no floating buttons when a mode has no bottom bar | OPEN | — | options built in the app, owner picks, build |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "going through ui go to facts then if you click Facts mapo then changing between runs and depth leaves the
buttons floating because depth has no bottom bar. this just feels awkward but im not sure how to handler it since we
dont want it to be jumpy either." and "maybe we want to find a better way to display the map keys and the tabs to
switch layers the same way in the same spot for each map maybe along an edge. (need to figure out salmon/game fish
switch then tho...) this will fix the floating buttons and make it consistent between tabs."

What to do: 2-4 whole options built in the app (ui-change skill), each showing Facts Runs and Depth, Conditions,
the Map tab with the salmon/game fish switch, at phone 360 and web 1280: the key and switch docked to one edge in the
same place on every tab, not moving when a mode's bottom card comes or goes. Keeps T1202 (top = search + day) and
T1497's credits. The owner picks; then build on both engines.

## Owner
- [x] 2026-12-11 — Key + switch place (Q1, phone 360 picture: A docked bar / B bar on the foot, room painted / C floating cells pinned / Today, branch `proposal/0121-r2`) → "A: docked bar (Recommended)". A.
