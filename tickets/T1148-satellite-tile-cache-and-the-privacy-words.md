# T1148 — Satellite tiles are very likely kept on the phone; the privacy page says "not stored"

Status: IN PROGRESS (b012/2) — left (Claude): the cache read on both kept phones, T1122's table

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1148 | Satellite tiles are very likely kept on the phone; the privacy page says "not stored" | IN PROGRESS (b012/2) | | the device check (step 1: what MapLibre's cache holds on an Android phone and an iPhone, how long, how big) when the Mac and phones are free; T1122's table (planning chat) |

Source: T1108's second scoping pass, 2026-11-25 (read-only). MapLibre Native keeps an ambient tile cache on disk, 50 MB
by default (upstream `include/mln/util/constants.hpp:53`), and the app never sets it (no call in `app/packages`
or `app/apps`). So Esri satellite tiles very likely go to disk on phones today, as far as Esri's cache headers
allow, while the privacy page says "not stored" (`app/tools/seo/html.ts:255`) and the style comment says "Never
stored" (`app/packages/map/style/layers.source.json:19`). NOT verified on a device.

Owner, 2026-11-25 (planning chat dialogs): to "turn the cache off (recommended) / keep the cache, reword the page":
**"Keep cache, reword the page"**. To "also say the imagery provider sees your IP address and the map area you
view (recommended) / only the cache rewording": **"Only the cache rewording"**.

Work: (1) verify on an Android phone and an iPhone: open satellite, then inspect the engine's cache database
(what is stored, for how long, how big); web: say what the browser cache does. (2) Reword the privacy page and the
style comment to what is true (proposal, his to clear: "Satellite pictures you have looked at are kept on your
device for a short time so they load faster; they are not sent anywhere else."). (3) Keep T1122's store-form
table in step. (4) A test pins the page's sentence to the cache setting, so a later change of one fails without
the other. Esri's terms do not say whether a device cache is allowed (see T1108); note it, no action.

Severity: low to medium (a privacy page that is not exactly true). Model: Sonnet (Opus for the device check).
Size: S. Owner: clears the sentence.

## Built 2026-11-26 (map engine chat; the words only, nothing checked on a phone)
The privacy page, More > Sources ("Shown only while online. Pictures you have viewed may be kept on this device so
they load faster.") and the licences table ("The Satellite ground, online only.") read core's `IMAGERY_KEPT_*`
(`app/packages/core/src/imagery.ts`); the style comment is reworded. `app/tools/imagery-cache.test.ts` holds the
words whole and fails when any source of ours names the engine's cache controls (step 4). Also in the PR, asked
by the planning chat: the privacy page's script list names the /gauges search and the gauge page's chart script.
Owed: step 1 on real phones (the sentence says "may be kept" until then); step 3, T1122's table.

Acceptance (the left part): what the cache keeps on both kept phones (what, how long, how big) is written here; the sentence stays "may be kept" or becomes "are kept" from that; T1122's table matches.

## Owner

- [x] 2026-11-25 — Satellite tile cache → "Keep cache, reword the page" and "Only the cache rewording" (2026-11-25).
- [x] 2026-11-25 — Clear the reworded privacy sentence about the satellite tile cache when it is drafted. → "Shortest": "Imagery is shown only while online. Satellite pictures you have looked at may be kept on your device so they load faster; they are not sent anywhere else."; the two app lines that said "never stored" → "Fix both now (Recommended)" (2026-11-26, map engine chat dialog).

## Phone proof (b012/2, 2026-12-07 20:23)
Both kept phones, satellite on (Layers, Satellite), online, panned a little, then the engine's cache read with sqlite3.
The phones run Mapbox's engine (not MapLibre), and the phone satellite is Mapbox Satellite (Maxar), not Esri.
Pictures: `T1148-files/ios-satellite-on.jpg`, `android-satellite-on.jpg`.
- Where: `.mapbox/map_data/map_data.db` (SQLite) in the app's private data: iOS `Library/Application Support/.mapbox`,
  Android `files/.mapbox` (the build is not debuggable, so `run-as` was refused; read with `adb root`).
- Yes, imagery is stored. Table `tiles`, url_template `mapbox://tiles/mapbox.satellite/{z}/{x}/{y}{ratio}.png` (z4-12) and
  `.../{z}/{x}/{y}.webp` (z0-15, low zoom). The tile pictures are in the `data` column.
  iPhone: 60 imagery tiles, 2.4 MB. Android: 119 imagery tiles, 5.2 MB. The pan on the iPhone added new rows
  (accessed times of the run); on Android the rows were already there and the count did not change.
- How long: the `expires` column is about 30 days after the fetch (min 28 days, max 30 days = 2592000 s), `must_revalidate` = 1 on every
  imagery row. This matches the server: one tile fetched (`api.mapbox.com/v4/mapbox.satellite/8/40/87@2x.png`)
  answered `cache-control: max-age=43200,s-maxage=2592000` and `x-mapbox-offline-ttl: 2592000`, with an ETag and Last-Modified.
  So the SDK keeps a tile on disk for the offline-ttl (30 days), not the 12 h max-age.
- How big: the whole file is 54 to 57 MB (iPhone 56.6 MB plus a 1.1 MB wal; Android 54.2 MB). Of that, about 46 to 49 MB is the
  app's own map data (3400 to 4000 `http://127.0.0.1:port/...mvt` tiles from its local server); imagery is 2 to 5 MB.
  The limit was not read: the app sets none (no cache size, clear or ambient call in app/apps or app/packages; the
  only Mapbox store it uses is the corridor TileStore regions). The file is already above MapLibre's 50 MB default, so the
  old "50 MB" in imagery.ts line 140 does not describe Mapbox; the SDK's own default applies. The `regions` table is empty.
- Web browser (Esri on the web; for Mapbox's headers): a browser HTTP cache obeys `max-age` (12 h; `s-maxage` is for shared
  caches only), stores the tile on disk until it is evicted, and after 12 h asks again with the ETag (a 304 if unchanged).
  No `no-store` is sent. So the web keeps a picture about 12 h, the phones 30 days.
- Not checked: Esri's headers (web only); the iPhone/Android expiry after a real 30-day wait; Android's `accessed` stamp.
Sentence: keep "may be kept": the phones do keep imagery (up to 30 days), but the web differs (12 h, Esri headers not read) and the engine decides, so "may" stays true everywhere; "are kept" would only be sure on the phones.
