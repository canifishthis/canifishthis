# T1577 — The Facts map looks the same whether opened from Runs or from Depth, and greys the other waters

Status: DONE — b65dd081e (T1570, #920, in rc.4); proof by f59ace969 (the test bed's facts-ways); for rc.5

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1577 | Facts map same from Runs or Depth; others grey | DONE | b65dd081e, f59ace969 | — (owner checks on rc.5) |

Source: owner 2026-12-14, phone screenshots (rc.3 build, 8:26) of Fraser River, Facts tab, opened two ways:
"Opening runs vs opening from depth in facts map makes map different.  Something for rc4" and
"Also it still takes a very long time to openopening from depth has no greyed out stuff for not selected items".
Opened from Runs: the regions are shaded purple behind the river. Opened from Depth: no region shading, and the other
streams are drawn blue, not greyed. Bridge Creek (8:28) shows the same blue streams around it.

## Work
One load path per screen (memory: same output whatever the way in): the Facts map draws one look whichever layer was
on when the user tapped. That look is T1570's pick: this water drawn, the other waters greyed. Phone (Mapbox) and web.
Proof: open the same water from Runs and from Depth; the two maps match.

## Cause (Claude)
The owner's pictures are of rc.3 (tag v0.12.0-rc.3, 2026-12-14 09:14). T1570 (#920, b65dd081e: the Facts map greys the other
waters, the owner's "A: grey others") merged at 15:11 the same day, after rc.3 was cut; rc.4 holds it. In rc.3 the Facts
window (T1506) showed the browse map under the card in its own look: the Runs layer's purple regions, the Depth layer's blue
streams. That is exactly the two pictures. Since T1570 the window takes the card's look (this water drawn, the others grey)
whichever layer was on.

## Proof (test bed `facts-ways`, n1_pixel_mapbox emulator, the Map ground)
- Fraser River and Bridge Creek opened by a tap on the map (the owner's way), Cultus Lake through search; each from the
  Facts tab on Runs, then on Depth, after a cold start: the settled card maps of the same water differ in 0% of the map's
  pixels (Runs against Depth), in all three runs (`t1577-frames`, `t1578-stamps`, `t1578-after`).
- The first open recorded (18 s of screen, cut 4 frames a second): from Depth the card shows an empty slot, then the plain
  ground, then the river drawn and the rest grey; no frame shows the browse map's blue streams in the card. From Runs
  likewise, no purple regions.
- Web: the web has no window (its Facts map is the card's own `MiniMap` with `DEPTH_CARD_MODES` / `STREAM_CARD_MODES`,
  `focus`, `selection="dim"`): one look by construction, whatever layer was on. No code change.
No change to how the map looks, so no 34d options: this is the owner's T1570 pick, reaching him in rc.4/rc.5.
