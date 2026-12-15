# T1582 — Offline maps shows the whole total: "Storage used" from the phone, plus an "Other" row

Status: OPEN — owner 2026-12-14 picked it (T1576, page option A); for a release after 0.12.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1582 | Offline maps: Storage used = all the app keeps; a "Map cache and other data" row | OPEN | — | 34d looks in the app (ui lane), owner picks, then build |

Source: T1576 ([measure.md](T1576-files/measure.md)). The owner's page said "Storage used 513.7 MB" while Android said
User data 610 MB: the page adds the release and the saved areas from the manifest and Mapbox's counts
(`packages/data/src/release/offline.ts:25` `offlineSizes`), and misses map pictures and fonts, feeds, Mapbox's cache and
kept pictures (about 26.8 + 70 MB on his phone).

Owner's pick, verbatim: "A: total + 'Other' row (Recommended)". Its words in the dialog: "'Storage used' becomes
everything the app keeps on the phone (read from the phone, so it matches Android's User data), plus one row 'Map cache
and other data · N MB' so the rows add up to the total. Risk low: reads only, deletes nothing."

## Work
1. 34d: 2-4 looks of the total and the new row built in the app (ui-change skill, `ui` agent; web first where the page
   exists on the web, then the phone, Mapbox), shot from the real screen; one A-D question; only the pick ships.
2. The total is read from the phone (the app's own folders), not added up from the manifest; the Other row is the
   total minus the rows above it. Plain words (memory app-words-plain-for-esl). Reads only: deletes nothing.
3. Check on the emulator: the page's total within 1 MB of the test bed's `storage-size` user data.
