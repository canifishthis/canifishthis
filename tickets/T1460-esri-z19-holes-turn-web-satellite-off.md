# T1460 — A z19 hole outside town turns the web's satellite off

Status: DONE — 35f77937a (#700). Not verified: a check on the live web (the shell test stands in). (tidy 2026-12-08: merged, ticket left open)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1460 | A z19 hole outside town turns the web's satellite off | DONE | 35f77937a | — |

Source: the owner, 2026-12-07. The live site's console showed "blocked by CORS policy" for
`World_Imagery/MapServer/tile/19/179187/84435?blankTile=false` and its neighbours. The owner asked "couldnt we fall back to 18 when no 19 is
availabel tho ?", then "that sounds good can we fix this in 0.12".

## What happens

Where Esri has no z19 imagery (rural BC stops at z17-18), it answers 404 (`blankTile=false`). The z18 tile at the same
place answers 200 with `Access-Control-Allow-Origin: *`; the 404 page carries no CORS header. The browser therefore
hides the 404 as a network error. MapLibre's `error` event has no status, and `useImageryReach.tileFailed(undefined)`
counted it as an outage (`outage: status !== 404`). Satellite turned off with the "can't reach" words, came back when
the 30 s recheck probe answered, and turned off again at the next hole. The map itself already overzooms the z18
parent into the hole.

## Fix (owner's pick, option A)

Keep maxzoom 19. A tile failure with no status asks the probe (one z0 tile) before it counts: the probe answering means
a hole, and the probe failing means an outage. Only one probe runs at a time. A status of 401, 403 or 5xx is still an outage at once.
The console lines stay: Chrome logs every 404 that has no CORS header.

Rejected: B, capping the source at z18. It loses the town detail. A pre-check against Esri's tilemap was also rejected: it needs a custom loader to silence
console lines only.

Review notes:
- A network that is gone while `navigator.onLine` still says online is now caught when the probe fails, between 1.5 s
  and about 17 s later, not at the first failed tile.
- A 5xx or 403 that comes without CORS headers also has no status. It counts only if the z0 probe fails too.
- Nothing is probed while the device says offline.
- A probe sent before a tile failed outright cannot answer "reached" over that failure.
