# Google Play: Data safety form answers (draft, T371)

The answers for Play's Data safety form, drafted from the code. Nothing here is the live form: check each against the
Play Console screen.

**OWNER** marks an answer you need to confirm. These are judgement calls, or depend on how the build is made.
Paths are under `app/` unless they say otherwise.

## First: which build is this form for?
The form has to describe the build you actually upload.
- The Play AAB is built by `deploy/staging/build-apk.sh`, which sets `EXPO_PUBLIC_APP_ENV=staging EXPO_PUBLIC_ENV_SWITCH=1`
  (`deploy/staging/build-apk.sh:42`). In that build, problem reports and crash reports go to the staging feeds worker
  (`apps/mobile/src/env.ts:41-45`, `:53-62`), and the data comes from `data-staging.canifishthis.ca` (`env.ts:25`).
- A `production` build (`apps/mobile/eas.json:15-16`) also sends them: problem reports and crash reports go to the
  production feeds worker, `https://feeds.canifishthis.ca/report` (`env.ts:44`, T404) and its `/crash`.
- **OWNER:** the answers below hold for both the staging-env AAB you upload today and a later production build; both
  send reports.
- Aside: `ENV_SWITCH=1` gives testers the environment switch on About. Decide whether closed testers should have it.

## What leaves the phone (the facts every answer rests on)

| # | What | Goes to | When | Evidence |
|---|---|---|---|---|
| 1 | Crash report (`crash/3`, T1164): app build, environment, platform, data release, screen kind, the open water's id and its pane, the part of the app whose boundary caught the error (a fixed list: the map key, a panel, search…), a random install id, the error's name, a scrubbed message (quoted text, numbers and coordinates removed) and the stack. Sent the same way under the same switch: the Android exit record (why the system closed the app, foreground or background, memory in use in MB, exit code, time) and the iPhone fatal note (kind of fault, in front or not, memory in use in MB, time); neither holds a crash dump, memory contents, a screen or a water (privacy page, "App errors") | our server (feeds worker `POST /crash`) | on by default; switch in More → Settings → Privacy (T703); only while online; an error met offline is dropped, except one that stops the app, which is kept in one slot on the phone and sent at the next start (`crashReport.ts:15-17`) | `packages/ui/src/crashReport.ts:2-17` (what is sent), `:154-168` (the payload), `:182` (default on), `:242` (the POST) |
| 2 | Problem report (`report/2`): reason, the text typed, an optional email, and the diagnostics rows left switched on: where you were (screen, water name + id, part, day), app version, platform, release, map view (layer, forecast day, zoom, **map centre to 3 decimals ≈ 100 m**), install id, the recent error log | our server (feeds worker `POST /report`) | only when the user presses Send; queued on the phone while offline | `packages/core/src/menu/report.ts:1-10`, `:110-114` (centre rounded), `:226-262` (the payload: only rows left on), `packages/data/src/report/outbox.ts:62` (the POST) |
| 3 | Install id: 16 random hex characters, made once on the phone, no personal data | our server, inside 1 and 2, and alone to the feeds worker `POST /map/start` (T1386) | with 1 (unless crash reports are off) and 2 (unless its row is off); and at each app start or return to the front, at most every 30 min, with "has shown the map" (T1386, no switch) | `packages/ui/src/crashReport.ts:158`, `apps/mobile/src/App.tsx:107`, `packages/data/src/spots/store.native.ts:101`; worker keeps up to 100 ids per error kind: `workers/feeds/src/crashes.ts:79`, `:191` |
| 4 | **A saved spot's coordinates, rounded to 0.01° (about 1 km; T371, owner 2026-11-04, `weather.ts:49-54`)** (a spot can be pinned "At my location", i.e. from GPS) and dates | **Open-Meteo** (third party, `api.open-meteo.com` / `archive-api.open-meteo.com`) | when a visit is logged, when a spot's coming-days panel loads, and when spots refresh (pull to refresh, and automatically on reconnect for a spot made offline) | `packages/data/src/spots/weather.ts:16-17`, `:55-56`, `:88`, `:146-147`; callers `packages/data/src/spots/visits.ts:169`, `:186-187`, `packages/data/src/spots/likeVisit.ts:176`, `apps/mobile/src/App.tsx:200`, `:461-465` |
| 5 | Satellite tiles for the area being viewed | **Mapbox** from the phone app (Maxar tiles, telemetry off, `with-mapbox-trial.js:27`); **Esri** from the website (`server.arcgisonline.com`, or `ibasemaps-api.arcgis.com` if a key is set) | only when the user picks the Satellite ground (off by default), plus one probe tile | `packages/core/src/layers.ts:141-143` (map default, satellite not), `packages/ui-native/src/shell/useMapColouring.ts:132-133`, `packages/ui-native/src/imageryProbe.ts:19`, `packages/map/style/layers.source.json:13`, `packages/map/src/endpoints.ts:46-58` |
| 6 | The phone's location (GPS fix) | **nowhere directly**: it centres the map and can pin a spot (whose place goes with rows 4 and 11) | foreground only; asked once on first open (T384), else on a tap | `apps/mobile/src/locate.native.ts:1-8`, `:26-31`, `:46`; `packages/ui/src/myLocation.ts:10` ("the fix goes to the map and nowhere else"); `apps/mobile/app.json:22-25` (when-in-use only, no background) |
| 7 | Photos / camera, for a spot | nowhere: kept on the phone with the spot; the phone's own backup (the user's Google account) holds the spots and smaller photo copies, which we never receive (T732, T1737) | user picks or takes one | `apps/mobile/src/pickPhoto.native.ts:12-29`, `packages/data/src/spots/store.native.ts:6`, `:16`; `apps/mobile/app.json:14-16` (no microphone) |
| 8 | Release, map tiles, gauge / salmon / in-season feeds, HYDAT | our data server (R2, `data-staging.` / `data.canifishthis.ca`) | app use | `apps/mobile/src/env.ts:25-26`; ordinary GETs with no user data; each carries the app version (`X-App-Version`) and, on the phone, the app's own User-Agent (T251, `apps/mobile/src/App.tsx:92-99`) |
| 9 | Share a water (a canifishthis.ca link); Directions (opens Google Maps with a spot's parking point) | the app or person **the user picks** | user tap only | `packages/core/src/share.ts:10-13`; `packages/ui-native/src/shell/SpotHost.tsx:107` |
| 10 | IP address | every server the phone talks to sees it | any request | our worker does **not** store it: reports keep only a salted hash for rate limiting (`workers/feeds/src/reports.ts:14-17`, `:144`); crashes store no IP, user agent or country (`workers/feeds/src/crashes.ts:12-15`) |
| 11 | Clarity answer (`clarity/1`, T2171): the river, the stretch tapped with its data release, the time, the day the water was seen, the place if marked on the map (3 decimals ≈ 100 m; a visit sent from Spots has its spot's, which is a GPS fix if it was pinned "At my location", unless taken off), one of five answers, a depth or NTU if typed, one photo if added (made small on the phone, without place, time or camera), the app version; no install id or email | our server (feeds worker `POST /clarity`) | only when the user presses Send; queued on the phone while offline | `packages/core/src/clarityAnswer.ts`, `workers/feeds/src/clarity.ts` |

Not in the app: accounts, sign-in, ads, advertising ID, analytics SDKs, third-party crash SDKs, purchases, background
location. Search and the rules run on the phone. The recent error log lives in memory only and goes out only inside a
problem report (`packages/ui/src/errorLog.ts:1-6`).

Retention on our server: problem reports 180 days (`workers/feeds/src/reports.ts:213`); a crash kind is deleted 90 days
after it was last seen (`workers/feeds/src/crashes.ts:21`, `:44`); test reports 7 days (`reports.ts:26`);
clarity answers as long as the clarity map is in use (T2171, owner 2027-01-01): they hold nothing that finds a person again. Their photos as long, or until someone in one asks.

## The form, question by question

**Does your app collect or share any of the required user data types?** Yes.

**Is all of the user data collected by your app encrypted in transit?** Yes. Every endpoint is `https://`
(`env.ts:25-38`, `weather.ts:16-17`, `layers.source.json:13`).

**Do you provide a way for users to request that their data is deleted?** Yes. There is no account. Users write to
privacy@canifishthis.ca, and reports and crash kinds are also deleted on their own (see retention above). URL:
https://canifishthis.ca/privacy. **OWNER:** the mailbox has to exist (an owner step).

### Data types
For each type Play asks: collected? shared? processed ephemerally? required or optional? purposes?

| Play type | Collected | Shared | Ephemeral | Required / optional | Purpose | Rests on |
|---|---|---|---|---|---|---|
| **Location → Precise location** | Yes | **Yes: Open-Meteo** | No (**OWNER**: Open-Meteo's own logging is unknown) | Optional (saved spots; a problem report's map centre; the place in a clarity answer) | App functionality (weather at a spot; the report's map centre; where the water was seen, T2171) | row 4. **Owner 2026-12-07: both Precise.** Spot place (about 1 km) and the report's map centre (about 100 m) are Precise in Play (Google's 3 km2 line); the App Store keeps Coarse for the spot. Earlier note (2026-10-29): the spot's coordinates are rounded to 0.01° (about 1 km) since T371 and can come from a GPS fix. Play calls a place "approximate" only when it is an area of 3 km² or more; 0.01° is about 0.8 km², so this stays under Precise (checked 2026-11-14). See "a cheaper answer" below. |
| **Location → Approximate location** | Yes | **Yes: Mapbox (phone app); Esri (website)** | No | Optional | App functionality | row 5 (the tiles for the viewed area). The report's map centre (row 2) is no longer here: it is under Precise location (owner 2026-12-07). |
| Personal info → Email address | Yes | No | No | Optional | App functionality (replying to a report) | row 2: sent only if typed (`report.ts:259-262`) |
| Personal info → name, address, phone, user IDs, other | No | | | | | no account, no field |
| App activity → **App interactions** | Yes | No | No | Optional | App functionality; Analytics | rows 1-2: the screen, the open water and its pane are sent with a crash and a report. **OWNER: new; the 10-29 draft left this out.** |
| App activity → Other user-generated content | Yes | No | No | Optional | App functionality | rows 2 and 11: the report text; the clarity answer |
| App activity → In-app search history, installed apps, other actions | No | | | | | search runs on the phone |
| App info and performance → **Crash logs** | Yes | No | No | Optional (**OWNER**: it is on by default with an off switch; Play counts that as optional only if users can turn it off, which they can) | App functionality; Analytics | row 1 |
| App info and performance → **Diagnostics** | Yes | No | No | Optional | App functionality | row 2: version, platform, release, recent errors |
| **Device or other IDs** | **Yes** | **Yes: Mapbox (phone app SDK, a per-install id at each map start)** | No | required: Mapbox's (no switch) and ours since T1386 (the phone sends the install id at start / return to front to count map users, no switch; owner signed 2026-12-13) | App functionality; Analytics (counting distinct installs per error; Mapbox counts its users, owner 2026-12-08; owner 2026-12-07: tick both, as the App Store) | row 3 and the Mapbox SDK (T1155; privacy page 2026-12-08). **OWNER: changed from "No" (10-29), because T352 added the install id.** |
| **Photos and videos → Photos** | Yes | No | No | Optional | App functionality | row 11: the photo of a clarity answer, if one is added (T2171). A spot's photos stay on the phone (row 7) |
| Audio, files and docs, calendar, contacts, messages, health and fitness, financial info, web browsing | No | | | | | none read or sent |

### A cheaper answer for Open-Meteo (not taken; the owner chose Precise, 2026-12-07)
If `weather.ts` rounded latitude and longitude to 2 decimals (about 1 km) before asking, the coordinates sent to
Open-Meteo would be approximate rather than precise. Open-Meteo's grid is coarser than 1 km anyway, so the weather would
not change. The form could then say "Approximate location" only, and nothing precise would leave the phone. That is
one small code change plus a weather test. It would be a new ticket. Nothing has been changed.

## Things to check before submitting
1. The privacy page (`app/tools/seo/html.ts` `privacyBody`, canifishthis.ca/privacy) says the same as this table,
   including the install id, the map centre on a report, Open-Meteo, and Mapbox (phone) and Esri (website).
2. The uploaded AAB is the build these answers describe (staging-env or production: reports on in both).
3. The listing's "private by design" paragraph matches (`docs/play/listing.md`). The 10-29 text said location
   stays on the phone, which is no longer quite true.
4. Families / target audience: 18+ (the listing draft), so the Families policy questions do not apply.
5. 2026-11-14: the privacy page was re-checked against the code and reworded (owner-delegated; effective 2026-11-14): GPS never sent, spot place rounded to about 1 km, report map centre to about 100 m, new "Sharing and directions" section.

## Owner answers (2026-11-04; the location and install-id answers below are replaced by 2026-12-07, see the table)
> **Settled 2026-12-07:** Precise location for the spot place and the report's map centre; the install id has App
> functionality + Analytics (a Play purpose, not an analytics service; the page's "no analytics services" stands).
- **Open-Meteo:** coordinates ROUNDED to 0.01° (~1 km) in every weather request (`weatherPlace`,
  app/packages/data/src/spots/weather.ts; test in weather.test.ts). Superseded 2026-12-07: declare PRECISE location
  (shared with Open-Meteo for app functionality).
- **Problem reports keep the map centre** (~100 m): precise location (2026-12-07), collected, user-initiated (the report is
  sent only when the reader sends it).
- **Device or other IDs: Yes** (the install id, T352) — and OPTIONAL: More → Settings → Privacy → "Send crash reports" (T703) turns crash
  reports (and our copy of the id) off; on by default. The phone map's SDK also sends Mapbox a per-install id at each map start (no switch).
- **App interactions: Yes** (the screen / last steps in a crash report) — optional the same way.
- **App name:** "Can I Fish This?" (web tab: app.json `web.name`; permission prompts; the SEO pages already). The
  Android launcher label is "Can I Fish?" (owner 2026-11-06: the short name only where the icon shows it).
- **Build:** the staging build (ENV staging, reports on) goes to internal + Closed testing.
