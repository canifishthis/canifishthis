# T1534 — Every map: the key and the layer switch in the same place, along an edge, never floating

Status: IN PROGRESS — left (Claude): phone pictures of the map key and credits spots on Facts, Conditions and Rules, on rc.3; merge is done; merged #839

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1534 | one spot for the map key + the mode/layer switch on every map tab (Facts Runs/Depth, Conditions Flow/Level/Temp/Change, salmon/game fish); no floating buttons when a mode has no bottom bar | IN PROGRESS | PR fix/T1532-map-credits-key | Claude: phone pictures of the map key and credits spots on Facts, Conditions and Rules, on rc.3; merge is done |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "going through ui go to facts then if you click Facts mapo then changing between runs and depth leaves the
buttons floating because depth has no bottom bar. this just feels awkward but im not sure how to handler it since we
dont want it to be jumpy either." and "maybe we want to find a better way to display the map keys and the tabs to
switch layers the same way in the same spot for each map maybe along an edge. (need to figure out salmon/game fish
switch then tho...) this will fix the floating buttons and make it consistent between tabs."

What to do: 2-4 whole options built in the app (ui-change skill), each showing Facts Runs and Depth, Conditions,
the Map tab with the salmon/game fish switch, at phone 360 and web 1280: the key and switch docked to one edge in the
same place on every tab, not moving when a mode's bottom card comes or goes. Keeps T1202 (top = search + day) and
T1497's credits. The owner picks; then build on both engines.

## Built (A, both engines)
- `FootLine` is a bar docked just above the bottom tabs on every map tab (Map, Facts Runs/Depth, Conditions): the card's fill, a line on
  top, the key chip first. It is the foot's last child, so the Runs card and the Conditions day tiles stand over it and a switch never moves it.
- The open key stands in the foot over the bar or the mode's card (`KeyOver`): opening it never moves the bar.
- The credits row stands over the whole foot on a phone (so over an open key at any text size), over the bar alone on a desktop
  (`creditsBottom`). T1301's held room for the Runs card is gone (the bar never moves).
- Tests: `InfoFoot.toggle.test.tsx` (the bar is last on Runs and Depth; the key floats), `T1189.foot.test.tsx`.

## Owner
- [x] 2026-12-11 — Key + switch place (Q1, phone 360 picture: A docked bar / B bar on the foot, room painted / C floating cells pinned / Today, branch `proposal/0121-r2`) → "A: docked bar (Recommended)". A.
