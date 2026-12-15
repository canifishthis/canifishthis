# T1577 — The Facts map looks the same whether opened from Runs or from Depth, and greys the other waters

Status: OPEN — rc.4; left (Claude): find why the two ways in differ, fix to one look, proof on both engines

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1577 | Facts map same from Runs or Depth; others grey | OPEN | | rc.4: cause, fix, proof |

Source: owner 2026-12-14, phone screenshots (rc.3 build, 8:26) of Fraser River, Facts tab, opened two ways:
"Opening runs vs opening from depth in facts map makes map different.  Something for rc4" and
"Also it still takes a very long time to openopening from depth has no greyed out stuff for not selected items".
Opened from Runs: the regions are shaded purple behind the river. Opened from Depth: no region shading, and the other
streams are drawn blue, not greyed. Bridge Creek (8:28) shows the same blue streams around it.

## Work
One load path per screen (memory: same output whatever the way in): the Facts map draws one look whichever layer was
on when the user tapped. That look is T1570's pick: this water drawn, the other waters greyed. Phone (Mapbox) and web.
Proof: open the same water from Runs and from Depth; the two maps match.
