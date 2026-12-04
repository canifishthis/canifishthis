# T1155 — Trial: the Mapbox engine on the phone apps (online satellite, corridor downloads, our own layers and painting), measured against today

Status: OPEN — after T1154's build switch (owner 2026-12-03); a trial on test builds, not a release

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1155 | Trial: the Mapbox engine on the phone apps (online satellite, corridor downloads, our own layers and painting), measured against today | OPEN — after T1154's build switch (owner 2026-12-03); a trial on test builds, not a release | — | owner 2026-12-03: T1154's build switch merges first; then the Mapbox engine code with the token steps and draft letter (owner made the single token `canifishthis` 2026-12-03); then device tests, numbers to him, he decides go / no-go |

Source: owner 2026-11-25 evening (planning chat), verbatim: "then we could have. the next ticket after that be a
testing it out for the apps. basically we can get a free token figure out how to properly have it in the map
being public repo and then test it with corridor downloading and mobile satellite online using it since it is mau
based. then we can gauge how similar it is to what we had (space requirements and performance) and also we can
make sure our pmtile thing we get working well and the painting etc still happens well and is performant." The
research handoff is `docs/app-integration/T1108-files/handoff-2026-11-25-offline-satellite-and-reversible-engine.md`
(its direction: the web stays on MapLibre + PMTiles; the phone app may move to the Mapbox SDK for the basemap and
imagery only, our PMTiles layers stay; switching back must stay easy; provincial orthophotos later if GeoBC grants
a licence). Related: T1108, T1154, T1148.

## Work
1. The token in a public repo: a public (pk) token restricted by app id / bundle id and URL, never in git (build
   secret, `EXPO_PUBLIC_…` at build time), contributors use their own; a secret download token only if the SDK
   install needs one (kept out of the repo and CI logs); what an attacker can do with the shipped token and the
   $0 overage + kill switch the owner asked for ("$0 overage + kill switch (Recommended)").
2. A Mapbox engine folder behind T1154's seam (`@rnmapbox/maps`), one native engine linked per build.
3. Test on real phones (a mid Android and an iPhone), each with a number and against today's MapLibre build:
   - our layers from the local tile server: do they draw, and is the painting (feature-state colouring of the whole
     province, a full pass timed; there is no batched call) as fast; theme and mode swaps; still-tap; pan and
     pinch feel; tile ids reaching the app.
   - online Mapbox Satellite: look and date on ten remote BC rivers beside Esri at the same places (pictures).
   - corridor download: one river corridor as an offline tile region: size on disk per km of river by zoom, time
     to download, what it costs in monthly users, the 750-pack limit, what happens offline.
   - app size, cold start, memory, battery; telemetry: what is sent and that it can be switched off.
4. Confirm in writing with Mapbox (the owner sends; a draft is provided): offline tile regions are covered by
   monthly-user pricing in SDK v11; what "no redistribution" means for an open-source app; the nonprofit program.
5. What changes outside the code if it goes ahead: the privacy page and the stores' data answers (a new third
   party sees map requests), the App Store content-rights answer, the credits, the `self-host-everything` list.
6. Report: a table (today against Mapbox), the pictures, how much of the MapLibre patch would still be needed,
   and a recommendation. He decides go / no-go; a build ticket follows a go.

## Acceptance
The owner has the numbers and pictures and has decided. Nothing ships to testers or the stores from this ticket;
the MapLibre build still builds and passes its tests at the end (switching back is one setting). Severity:
feature trial. Model: Opus. Size: M–L. Owner: the Mapbox account and token, the letter to Mapbox, the decision.

## 2026-11-25 night: from T1154's scoping
The local tile server for our PMTiles is built HERE, for the Mapbox engine only (MapLibre stays on
`pmtiles://file://`: moving it would blank the map offline on Android and drop the colours; see T1154). So the
trial also has to prove on Mapbox what MapLibre gets from the file path: the map offline in airplane mode, the
per-tile feature ids for colouring, and that the server's tiles do not evict the satellite cache.

## Token plan (Work 1; read 2026-12-03 from Mapbox's own pages and rnmapbox's)
- No secret download token: Mapbox dropped it ("MAPBOX_DOWNLOADS_TOKEN is no longer needed", rnmapbox
  `android/install.md`; mapbox-maps-ios v11.8.0 notes; the SDK's maven files answer without a login, checked
  2026-12-03). The engine uses `@rnmapbox/maps` 10.3.19 (2026-11-22, Maps SDK 11.33.0). Should one come back, it is
  `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` in the shell only, never the plugin option (that one writes it into gradle files).
- The public token (`pk.`) lives where the app's other keys live (owner 2026-12-03: "good place to store it github
  can use too", "the same secret location for app and android tokens"): on the Mac `~/.canifishthis/mapbox-token`
  (beside the Play and App Store keys), and the GitHub Actions secret `MAPBOX_PUBLIC_TOKEN`; both listed in
  `docs/runbooks/secrets.md`. A Mapbox build reads `MAPBOX_PUBLIC_TOKEN` (never an `EXPO_PUBLIC_` name: Expo bundles those) from the environment (CI sets it from
  the secret) or else from that file, and stops, named, when both are missing. Never in git or a CI log; contributors
  use their own.
- It CANNOT be locked to our app ids: Mapbox's token limits are by web address only and "Requests from mobile
  applications built with the Mapbox Maps or Navigation SDKs" are listed as not supported (tokens guide). Anyone who
  pulls it out of an APK can use it on the owner's card. ONE TOKEN, `canifishthis`, for the trial and, on a go, for
  release (owner 2026-12-03, Owner below): kept on test builds while the trial runs; on a no-go it is deleted. Once a
  release carries it, deleting it blanks every installed map until an update, so before it ships the over-use warnings
  (T1386) are in place.
- No spending cap exists ("Mapbox does not provide the ability to cap your monthly billing"; usage emails "never pause
  your service"). The kill switch is deleting the token: the map then shows no Mapbox tiles. The free tier is 25,000
  monthly users on the phone SDK, offline downloads included ("included in the regular monthly active user (MAU)
  billing"); a trial on a few phones is a handful of users. At most 750 tile packs offline.
- Telemetry off from the first launch: `Mapbox.setTelemetryEnabled(false)`, and on iOS
  `MGLMapboxMetricsEnabledSettingShownInApp`.

### The owner's steps (about 5 minutes)
1. In the Mapbox console (console.mapbox.com), Tokens, "Create a token". Name it `canifishthis`. Leave every
   public scope as it is (styles:tiles, styles:read, fonts:read, datasets:read) and tick NO secret scope. No URL limit
   (it would not apply to the phone apps).
2. Copy the token (it starts `pk.`). In Terminal: `pbpaste > ~/.canifishthis/mapbox-token` (the token alone, one
   line), then `gh secret set MAPBOX_PUBLIC_TOKEN < ~/.canifishthis/mapbox-token` from the repo folder. Do not paste
   it in the chat or a ticket.
3. Billing, Usage notifications: turn on the email at the lowest marks it offers for "Maps SDKs for Mobile".
4. On a no-go, delete `canifishthis` in Tokens (on a go it stays: it is the release token too).
Done 2026-12-03 (steps 1 and 2): the token `canifishthis` is in `~/.canifishthis/mapbox-token` (mode 600, one line,
`pk.`, checked without printing it) and the GitHub secret `MAPBOX_PUBLIC_TOKEN` is set. Step 3 is his to confirm.

### Letter to Mapbox (Work 4; the owner sends it to support)
> Hello. I build Can I Fish This?, a free, open-source fishing regulations app for British Columbia (Android and
> iOS). I am testing the Maps SDK (v11, through @rnmapbox/maps) on test builds and would like to confirm three things
> before deciding:
> 1. Offline tile regions downloaded with TileStore in Maps SDK v11 are billed only through monthly active users, with
>    no per-tile or per-download charge, including Mapbox Satellite.
> 2. The app's source code is public. The token is passed in at build time and is not in the repository. Is anything
>    else needed for an open-source app to meet the "no redistribution" terms, given that users only see tiles inside
>    the SDK and the offline cache stays inside the app?
> 3. Is a free public-interest app like this eligible for the Mapbox Community (nonprofit) program, and when is the
>    next review?
> Thank you.

## Owner

- [ ] 2026-11-25 — When T1154 is done: create a free Mapbox account and a restricted public token for the trial builds (steps will be handed to you), and send the confirmation questions to Mapbox (a draft comes with them).
  2026-12-03: moved later: the steps and the draft now come with the Mapbox engine PR (answer below).
- [x] 2026-12-03 — The card: he has added a card to the Mapbox account (his words: "i have added a card to my account
  can we link account?"). So the trial is not the no-card trial (100 monthly users, no satellite, one token that cannot
  be deleted); satellite can be measured. Linking is a token he makes and keeps in a file on the Mac, outside the repo
  (steps in this ticket's token plan); nothing logs in to his account.
- [x] 2026-12-03 — Over-use protection: "we need to make sure we build in protections for over usage that would notify
  me long before through the worker. this is an after trial task" -> T1386, after the trial, only on a go.
- [x] 2026-12-03 — Where the token lives: "good place to store it github can use too" and "the same secret location
  for app and android tokens etc too" -> `~/.canifishthis/mapbox-token` beside the other build keys, and the GitHub
  secret `MAPBOX_PUBLIC_TOKEN` (token plan above). Moving every secret to one cloud store: "make that a future ticket"
  -> T1387.
- [x] 2026-12-03 — Checking our style against Mapbox's rules: he asked for a Mapbox style validator test; Mapbox's
  validator (`@mapbox/mapbox-gl-style-spec`) is licensed only to Mapbox account holders, so not for a public repo's
  CI. → "Mac-only script (Recommended)": `app/tools/mapbox-style-check.mjs`, run by hand, installs it outside the repo
  and checks every phone look the Mapbox engine composes. Its first run found MapLibre's `text-variable-anchor-offset`
  (the route map's labels) unknown to Mapbox; the Mapbox dialect now writes Mapbox's spelling, pinned in
  `tools/style-golden.test.ts`; 28 looks, no errors.
- [x] 2026-12-03 — One token or two: Claude advised a trial token now and a fresh release token after a go (a token
  in released apps cannot be deleted without blanking their maps; usage stays apart). He chose one: "i made a token
  called canifishthis and ran command to add it. it will be the single token" -> `canifishthis` is the trial's and,
  on a go, the release's token (token plan above); file and secret checked in place the same turn.
- [ ] 2026-11-25 — After the trial: go / no-go on the Mapbox engine for the phone apps, from the numbers and pictures.
- [x] 2026-12-03 — 0.12.0 and Mapbox: switch engines in 0.12.0, or a trial only? → "Test-build trial only (Recommended)"
  (2026-12-03): 0.12.0's UI fixes ship on MapLibre; this trial runs on a test build, then he decides. 0.12.0 scope = all
  the small UI improvements plus this trial (T1373).
- [x] 2026-12-03 — Start order: the build switch (T1154 step 4, `EXPO_PUBLIC_MAP_ENGINE`, branch
  `refactor/T1154-engine-switch`, unreviewed since 2026-11-26) first, or all in one branch? → "Finish the switch first
  (Recommended)": the switch is brought up to date with main, reviewed and merged on its own. The Mapbox engine
  follows in its own PR. MapLibre stays the default.
- [x] 2026-12-03 — The Mapbox account and tokens: → "I build first, token later (Recommended)": the engine code and the
  token handling are written now, not yet run on Mapbox. The account and token steps ($0 overage, kill switch) and the
  draft letter to Mapbox come with that PR. Device tests start once he has the tokens.
  Claude's plan, not an owner answer: two tokens, a public one in the app (locked to our app id) and a secret one used
  only to download the SDK at build time. Check at build time whether the SDK still needs the secret one.
- [x] 2026-12-03 — Owner: "make sure the secrets are not visible to users of the app". No secret token ships (an `sk.`
  stops the build). The public `pk.` token ships in Mapbox's native resource, as in every Mapbox app, never in the JS
  bundle. session.sh refuses an APK that breaks either rule. Owner also: no "magic waits" (the token is native, not timed).
- [x] 2026-12-03 — Owner: "make sure all the tests dont use up MAU for mapbox dev should only be a single user
  ideally". Mapbox counts a user per install: a reinstall or a wiped app is a new one (its id lives in the app's data,
  `MapboxSharedPreferences.xml`). Until then each Mapbox test run made 2-3 (a fresh emulator disk, the session's
  uninstall, the install scenario's clean app): 8 Mapbox runs by 20:30, so 8-16 users (Mapbox's statistics page has the
  real count). Now a Mapbox run uses its own emulator whose disk is
  kept (`n1_pixel_mapbox`, cold boot, no snapshots), updates the app with `install -r` (same user), and refuses any
  uninstall or wipe without a stated reason; each new Mapbox user is logged in `~/.canifishthis/mapbox-users.tsv`
  and the month's count is printed on every run.
- [x] 2026-12-03 — Work 3 (head-to-head) lost the Mapbox emulator's app install: a build session's `install -r` was
  followed in the same second by the emulator's kill, so the new APK never reached the disk ("missing scanned package");
  the app's data folder (Mapbox's settings in it) stayed. Asked how to reinstall -> "Keep the data (Recommended)":
  copy the data folder off first (root), install outside the guard, put the copy back if Android wiped it; logged in
  `~/.canifishthis/mapbox-users.tsv` with that reason either way.
  Done 2026-12-03: the data was kept by `install -r` (Mapbox's id file unchanged), no restore, not a new user.
- [x] 2026-12-03 — Work 3, the corridor download: "river corridor isnt implement yet? this chat shouldnt implement
  those". Asked about the airplane-mode / satellite-cache test, which needs the same test-only build -> "Skip it and
  remove my test-only code": no on-device corridor, airplane-mode or cache-eviction measure; the report says why and
  gives only a desk estimate of a corridor's tile packs from Mapbox's published rules; the harness files are removed
  from exp/T1155-head-to-head.
- [x] 2026-12-03 — Work 3's scope: "this chat is just to see general speed comparison". And from his phone: "the
  internal test build with mapbox is very fast and feels faster then maplibre". The report leads with speed, puts his
  phone impression beside the emulator numbers, and gives satellite, size and telemetry one line each.
