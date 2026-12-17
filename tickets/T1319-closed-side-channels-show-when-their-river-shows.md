# T1319 — A side channel with its own rule shows whenever its river shows
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1319 | A side channel with its own rule shows whenever its river shows | OPEN | — | next release: the rule for "special", zoom options with pictures to the owner, then tiles + style; plus T1320 (merged, T1599) |

Release: future
Affects: data

Owner 2026-11-29, Play Internal build 45 (Stave River, the Ruskin Spawning Channel, Salmon view; screenshot kept in the planning notes): "Closed channels on a river (the channel is closed) should be visible when the river is visible so users don't miss it if they don't zoom in. This is only true if they are special in some way regulation wise like this."
Today: a side channel is drawn only from a closer zoom than its river, so at the river's zoom a closed channel beside open water is not on the map at all.
Work: 1. "special" as one rule on the data: a side channel whose answer differs from its river's (closed where the river is open, or its own rule or licence); a channel that just follows its river (T1146) keeps today's zoom. 2. those channels go into the tiles from the zoom their river first shows at (tile size checked), drawn so a thin channel is still seen (a minimum width or a marker; 2 to 4 looks with pictures to the owner). 3. the same on the card's Map tab and in the three themes.
Acceptance: at the lowest zoom the Stave River shows, the Ruskin Spawning Channel's closure is on the map; a channel with its river's answer is unchanged; pinned on the real tiles by a data test.
Depends: T1146. Size: M. Owner: picks the look. Default: n/a.

## Merged in 2026-12-15 (T1599): T1320 — A lake on a river shows for as long as the river through it shows
From tickets/T1320-a-lake-on-a-river-shows-as-long-as-the-river.md (full text in the archive after the next archive pass).
1. Find how a lake's first zoom is set today and list the lakes that drop out below the zoom their through-river is still drawn at (owner 2026-11-29, Kamloops Lake vanishing before the Thompson: "Maybe lakees get the magnitude of the stream through them and use that as an orthogonal visibility thing?").
2. His idea as the rule to test: a lake takes the stream order of the biggest river through it and shows from the zoom that river shows from, next to (not instead of) its own size rule; a lake with no through-river keeps today's rule. Options with pictures to the owner if another fits better.
3. The lake keeps its OWN answer and colour; only when it shows changes. Check tile size. Acceptance: at every zoom where a river is drawn on both sides of a lake, the lake is drawn; pinned on the real tiles by a data test; Kamloops Lake shows at the zoom of his screenshot. Same tiles pass as above. Size M; the owner confirms the rule.
