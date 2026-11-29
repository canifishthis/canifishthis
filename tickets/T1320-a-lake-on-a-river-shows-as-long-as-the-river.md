# T1320 — A lake on a river shows for as long as the river through it shows
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1320 | A lake on a river shows for as long as the river through it shows | OPEN | — | next release: measure, the rule to the owner with pictures, then tiles + style |

Owner 2026-11-29, Play Internal build 45 (Rules map, province zoom; screenshot kept in the planning notes): "Looks weird Kamloops lake vanishing before the streams. We need to handle this well. Maybe lakees get the magnitude of the stream through them and use that as an orthogonal visibility thing?"
Seen in his screenshot: at about 50 km to the scale bar the Thompson River is drawn into and out of Kamloops Lake, but the lake is not, so the river has a gap; Adams, Shuswap, Quesnel and Okanagan lakes are drawn at the same zoom.
Work: 1. find how a lake's first zoom is set today (area? name rank?) and list the lakes that drop out below the zoom their through-river is still drawn at. 2. his idea as the rule to test: a lake takes the magnitude (stream order) of the biggest river through it, and shows from the zoom that river shows from, next to (not instead of) its own size rule; a lake with no through-river keeps today's rule. Options with pictures to the owner if another rule fits better. 3. the lake keeps its OWN answer and colour (a lake must not answer to its river); only when it shows changes. Tile size checked.
Acceptance: at every zoom where a river is drawn on both sides of a lake, the lake is drawn; pinned on the real tiles by a data test; Kamloops Lake shows at the zoom of his screenshot.
Depends: none (same tiles pass as T1319). Size: M. Owner: confirms the rule. Default: n/a.
