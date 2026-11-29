# T1316 — After a data update everything follows the new release, with no app restart
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1316 | After a data update everything follows the new release, with no app restart | OPEN | — | next release: find every reader that holds the old release, one refresh path, a device-driver flow |

Owner 2026-11-29 (Play Internal build 45): "the update was done but basically what happened is the add needed to be restarted then the new runs was there working. So we need to add a ticket for next release to properly refresh everything after an update happens etc.."
Seen at the 0.10.0 staging update: the data update finished, yet Runs said "Run timing is out of date for this map, so it isn't drawn." until the app was restarted. Likely (not yet proven): after the swap some readers still hold the old release; the run-timing pairing reads the map version the session started with (`packages/ui/src/runTiming.ts`, `i.tiles`), while the server's run timing is the new map's.
Work: 1. list everything that reads the release or the map version in a running app (the map's tiles and style, the stores, run timing's pairing and capture, the depth files, search, the freshness page, prewarm) and what each does when the update lands. 2. ONE signal "the release changed" that every one of them follows (one load path per screen), or an honest "Restart to finish" prompt if a part cannot follow live; never a wrong message. 3. the same on the web tab across a release (T1016).
Acceptance: a device-driver flow updates the data with the app open, then, with no restart, Runs draws, the map shows the new release, and More > Data names it.
Depends: T1310 (the download), T1016. Size: M. Owner: no. Default: n/a.
