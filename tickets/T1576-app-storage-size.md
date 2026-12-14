# T1576 — The app takes 714 MB on the phone: make it smaller

Status: OPEN — owner 2026-12-14 (phone, Pixel, 0.12.0 rc.3): for a release AFTER 0.12.0, not the rc.3 rebuild

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1576 | App storage 714 MB (user data 610 MB): reduce it | OPEN | — | after 0.12.0: measure what fills user data, then options |

Source: owner 2026-12-14, screenshot of Android Settings → Apps → Can I Fish? → Storage (0.12.0): App size 78.59 MB,
User data 610 MB, Cache 25.70 MB, Total 714 MB. Owner: "Add future ticket for release after 0.12.0 for reducing this".

Owner's second screenshot (More → Offline maps, same day), asking "Where": the province map regions show only "Part of
the province map · on this phone" with no size; three satellite saves show 65.0 + 57.5 + 66.3 MB (about 189 MB, "2% of
your satellite space used"). So about 420 MB of the 610 MB user data has no line on any screen.

## Work
1. Measure first, on the emulator (reinstall only): what is in user data, by file and folder (offline release data,
   map tiles, older releases kept beside the new one, feed caches, photos, logs), and how it grows across a release
   update. Say which part is the angler's own (spots, photos: never dropped) and which can be fetched again.
2. Then options to the owner (34d where it shows on screen): for example keep only one release on the phone, drop
   superseded tiles after an update, a smaller tile set or zoom range, compress what is stored, a "storage" line in
   More that shows the size and frees what can be fetched again, and a size on the Offline maps page for the province
   map and the regulations, so the whole 610 MB is accounted for on screen. The app stays fully offline (memory app-port-direction).
3. Add the size to the test bed's speed / size report so it is watched each release.
