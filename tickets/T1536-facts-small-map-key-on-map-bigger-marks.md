# T1536 — Facts small map: the key on the map not under it, bigger marks, river items named on the map

Status: OPEN — 0.12.1 (looks: options for the owner, AGENTS 34d)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1536 | Facts map: legend under the map takes room → a key on the map; the marks are tiny; "Along the river" items named on the map when zoomed in; reorder the stream Facts | OPEN | — | options, owner picks, build |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "also the small maps in Factys have a legend under the map this takes up a lot of space. ideally we should
have a key or on image legend for these instead to free up some screen space. in Facts small map the icons on the map
are TINYYY too. also for streams the Along the river what the labels refer to are far down the page so that map
doesnt really show the items well maybe when a user zooms in it says what it is too on the map? only when zoomed in a
ways also reorder the info ?"

What to do: options built in the app for (a) the key on the map (the shared `MapKeyChip`/`MapKeyCard`, likely
the same as T1534) in place of the legend under it, (b) the marks at a readable size, (c) "Along the river" items
labelled on the map past a zoom, (d) the stream Facts order with "Along the river" near the map. The owner picks.
