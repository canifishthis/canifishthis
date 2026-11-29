# T1284 — Change colouring is back: one Change cell ends the forecast row

Status: DONE (119bd0f36, 809569b50, 854ba35a9) — the cell shows a symbol (owner: "use a symbol for change instead of color bands in icon. make it look good please")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1284 | Change colouring is back: one Change cell ends the forecast row | DONE | 119bd0f36, 809569b50, 854ba35a9 | —; the request walk's Change moment is not restored; with Change on and no forecast for a group no cell is lit; the key is on the map (owner: "when change is toggled the legend for what the colors means should be on the map like the run colors") |

Owner 2026-11-28 (same answer as T1283): "Also need to make sure we still have a way to see the change visually with the delta colouring of streams." Work: one "Change" cell at the end of the forecast row sets the existing "change" horizon; the change key returns to the foot; links carrying Change work; the pins that say no control offers a day outside Now..+7 are updated. The water card's day list stays without Change.
