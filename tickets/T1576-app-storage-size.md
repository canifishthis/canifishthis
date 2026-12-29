# T1576 — The app takes 714 MB on the phone: make it smaller

Status: OPEN — owner 2026-12-14 (phone, Pixel, 0.12.0 rc.3): for a release AFTER 0.12.0, not the rc.3 rebuild

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1576 | App storage 714 MB (user data 610 MB): reduce it | OPEN | — | step 1 measured ([measure.md](T1576-files/measure.md)); step 3 (size in the release report) in review; step 2 picked (A + A, see "Picked by the owner"): build lanes next |

Release: next release
Affects: mobile app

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

## Progress
- 2026-12-14 step 1 measured: [T1576-files/measure.md](T1576-files/measure.md) (one release 351.7 MB, nothing left behind by an
  update; Remove keeps a satellite area's pictures for a while; about 70 MB of his 610 MB not yet named). Step 3: the
  test bed's `storage-size` after the rc speed bench, four size rows in the speed report.

- 2026-12-14 follow-on: the unnamed ~70 MB found (Mapbox's map cache ~55, a third of it our own tiles; satellite
  leftovers ~10-15) and the cache (a rule-book copy 11.7): [T1576-files/savings.md](T1576-files/savings.md). Owner picked
  "C: B + big changes", "Drop basemap's copy (Recommended)", "All data changes in rc6 but it isn't a rush doesn't need to
  be done tonight": tickets T1584-T1591.

## Picked by the owner
- 2026-12-14 (dialog, two questions): what to shrink: "A: free removed areas (Recommended)": Remove and "Choose
  another part" free that area's satellite pictures at once; built and reviewed by Opus (W69). The page: "A: total +
  'Other' row (Recommended)": "Storage used" is everything the app keeps on the phone, plus one row "Map cache and
  other data · N MB"; 34d looks built in the app first. Not picked: lighter forest fills, basemap one zoom out,
  "Free up" button.

## Progress 2026-12-16 (batch B6, lane b6-size): where it stands now, from the build output
- Picks T1584-T1591 are merged (rc.6): the live tiles are now atlas 136.19 + basemap 118.46 = **254.7 MB** (was 263.0 on his
  page; `data/generated/tiles`, decimal MB). Still open from savings.md and not ticketed or picked: R1 run timing gzipped
  (-4.8), P2 rule-book photos (+1.4), A4 z12 dropped (-33 EST, T1589 postponed), K1 coho (-2.6, a look: 34d), C1 a better
  tile codec (-28.7 EST) which is T1445.
- T1445 measured the brotli half for real (-13.4 MB, 5.3 % of the tiles; see its Progress) and built both phone decoders;
  the owner's codec pick (brotli -13.4 or zstd + dictionary -28.7) is the next gate for the biggest remaining saving.

## Owner
- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
