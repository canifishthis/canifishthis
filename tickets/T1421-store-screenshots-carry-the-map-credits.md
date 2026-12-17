# T1421 — The App Store screenshots show the map as the phone does, with the Mapbox logo and the credits

Status: OPEN — filed 2026-12-04; for 0.12.0 (T1411); owner picked A (shoot from the phones); T1435 is on main (ba5929ab4), so the phones print the credits; next (Claude): the phone capture and the re-shoot; then the owner uploads

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1421 | The App Store screenshots show the map as the phone does, with the Mapbox logo and the credits | OPEN | — | Claude: the phone capture, the re-shoot; then owner: the upload |

Release: this release
Affects: mobile app

Source: owner 2026-12-04: "make sure ... that the screenshot for apple contain proper watermarking".

## Today
- The store set (T1072, `app/tools/store-shots.mjs`, `docs/app-integration/store/graphics/store/`) is shot from the
  web build: MapLibre, Esri imagery, MapLibre's credits. From 0.12.0 the phones draw Mapbox (T1411), so the pictures
  would no longer match the app, and they would lack the Mapbox logo and credits.
- `deploy/staging/appstore-screenshots-push.py` uploads a set. The upload is the owner's step.

## What done looks like
- First, read what Mapbox's terms ask of marketing pictures and screenshots: the logo, the text credits, the imagery
  credit (Maxar), and © OpenStreetMap. Cite the pages in this ticket.
- Every map in the App Store set shows the Mapbox logo and the credits as the phone shows them after T1420, unaltered
  and readable. Pictures with no map need nothing.
- The way to get there:
  - shoot from the phone build (iOS simulator on the Mapbox build); or
  - make the web shots draw the same map and credits.
  Pick with the owner. Mapbox shots follow T1411's monthly-user rules (one test user, no new installs).
- Check the Play set the same way (same terms) and say whether it changes too.
- The owner gets before / after pictures, then the upload command (`appstore-screenshots-push.py --check`, then
  `--commit`). The upload is his.

## What the terms say (read 2026-12-06; quotes as the fetch returned them, not checked against the raw page)
- Mapbox attribution guide, https://docs.mapbox.com/help/dive-deeper/attribution/ : "Mapbox requires two types of
  attribution: a logo and text attribution." The text names Mapbox, OpenStreetMap and "Improve this map". "You may not
  style the Mapbox logo." Static and print maps: "need to be attributed in the same fashion as you would cite a
  photograph." The page has NO screenshot or app-store rule; a screenshot is a static map, so we treat that line as the rule.
- Satellite, same page: "If you choose to use one of our Satellite styles, you must also include © Maxar as a link
  to https://www.maxar.com/." (The page does not say Vantor.)
- Mapbox ToS, https://www.mapbox.com/legal/tos : "You may not remove any proprietary notices or product identification
  labels from the Services." Nothing on screenshots. NOT READ: the Product Terms (a PDF) and the trademark page (404).
  Open: ask Mapbox support, or read the PDF, if we want a firm word on marketing pictures.
- OpenStreetMap, https://osmfoundation.org/wiki/Licence/Attribution_Guidelines : "Attribution must be legible and
  understandable"; it "should not require individuals to interact with the map ... to see the attribution"; "Static
  images must be generally attributed the same way as interactive maps"; "© OpenStreetMap" is acceptable. A tap-open
  credits list therefore does not do for a picture: the text must be printed in it. Exemptions (under 100 features,
  small thumbnails) do not fit a full-screen map. The wording "readily visible" from openstreetmap.org/copyright was not read.
- Apple, https://developer.apple.com/app-store/review/guidelines/ 2.3.3: "Screenshots should show the app in use ...
  They may also include text and image overlays"; 2.3.1(a): marketing "in a misleading way" is grounds for removal.
  Specs, https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/ :
  PNG or JPEG, up to 10 per size, "can't include alpha channels". Nothing on cropping or device frames.
- Google Play, https://support.google.com/googleplay/android-developer/answer/9866151 : "Screenshots must demonstrate the
  actual in-app or in-game experience"; "Taglines should not take up more than 20% of the image"; "Stylized
  screenshots that break UI across multiple uploaded images are allowed"; device frames discouraged.
- So: every picture with a map shows the Mapbox logo and the printed credits (© Mapbox © OpenStreetMap, and © Maxar on
  satellite), unaltered, legible, not cropped away and not under a caption. Marketing text beside the card is allowed
  by both stores.

## How the set is made today
- `app/tools/store-shots.mjs` + `store-shots.json` + `store-shots/`: headless Chrome shoots the WEB app (MapLibre, Esri
  imagery, MapLibre's credits) at each raw size, then frames it: caption bars over the card, at the store's pixel size.
  Output `docs/app-integration/store/graphics/store/<theme>/<target>/` (gitignored, A6: never committed).
- ONE set: 7 frames, the same for every target (`play-phone` 1080x1920; `appstore-6.9` 1320x2868, `appstore-6.5`
  1242x2688, `appstore-6.3` 1206x2622). So the Play phone set is the same pictures, from the same web raw shots.
- Frames with a map: 01-map; 21-rivers (the change map, composed); 16-split (the river's sections map, composed);
  22-salmon-runs (04-salmon, 05-runs; check whether a map shows); 23-spots-offline (07-saved-spot); 06-search (map under
  the results). 18-regs-trout and the chart half of 21 have none. Composed frames CROP each capture (fractions of its
  height), which can cut the logo and credits row off: the crops need checking whichever way is picked.

## The two ways
- A. Shoot from the phone (iOS simulator `n1_iphone_mapbox`, Mapbox build). The pictures are the real app: the SDK's own
  logo and (i), our credits row, Mapbox Satellite or streets. Cost: a new capture path (the testbed `run-ios.mjs` drives
  the app; today there is none for the store's seven scenes, each needs seeded state: the day's river, a saved spot, the
  salmon list, search), new pixel sizes (simulators: iPhone 17 Pro Max for 6.9", others for 6.3"; 6.5" is a re-frame of
  the 6.9" raw as today), and the Play set from the Pixel emulator `n1_pixel_mapbox` (1080x1920 is the Pixel size). Heavy
  jobs through heavy.sh, build about 15-25 minutes plus each shoot; the kept device is reinstall-only. Largest job:
  perhaps 2-3 days for 7 scenes x 2 platforms, mostly scene seeding.
- B. Make the web shots draw the same map and credits. The web is MapLibre, so it cannot show the Mapbox logo or
  Mapbox's own satellite imagery; we would need Mapbox GL JS on the store-shots build only. That brings its own
  token, billing (a web map load is a billed load, not a monthly user) and a build that differs from the shipped web
  (rule: the web gets only web features; the pictures would show a map the web does not run). Cheaper per frame, but
  the pictures would no longer be the app, and Apple 2.3.3 / 2.3.1(a) says the screenshot shows the app. Rough cost:
  1-2 days, plus an ongoing divergence to keep.
- Recommendation: A. It is the only way the pictures are the app, with the logo and credits being the SDK's and our
  real ones, so nothing is drawn to look like attribution. Do the map frames from the phone (01, 21 map half, 16 map
  half, 23, 06) and keep the web for frames with no map (18, the chart half of 21, 16's rules half) only if the
  frame styles match; otherwise shoot all seven from the phone for one look. The owner picks.
- Play: the same terms apply (Mapbox's rules do not depend on the store). The Play set is the same web pictures, so it
  changes too: with A, shoot the Play set from the Pixel emulator; with B it comes free. Google's 20 % tagline cap
  is already enforced by `rules.mjs` and still holds.

## Sample
- One raw frame of the Rules map from `n1_iphone_mapbox` (reinstall only, built from `origin/main` 1cd8b245c, through
  heavy.sh on lane 3), 1206x2622 = the App Store 6.3" size, no caption: `/private/tmp/claude-502/s/378517516199/scratchpad/T1421/T1421-sample-appstore-6.3-map.png`
  (kept out of git, A6; scratchpad may be cleared by a reboot).
- What it shows: the SDK's Mapbox wordmark and (i) bottom left, the scale bar, the Game fish row. NO printed text
  credits (no "©" chip or line) in this picture. So today's phone map alone is NOT enough for a store picture:
  the credits are one tap behind the (i), and OSM's guide says attribution must not need a tap. Either the shot
  must also carry a printed credits line (a store-shots-only overlay would be "drawn", so the app itself should show
  it, which is T1420's job: check why the chip is not on screen here), or the owner asks Mapbox. Not verified: whether
  T1420's chip is hidden in this build or this state.

## Built (2026-12-07, Claude)
- The phone capture path: `scripts/heavy.sh … session-ios.sh -- node app/tools/testbed/run-ios.mjs store-shots` (kept `n1_iphone_mapbox`) and
  `… session.sh -- node app/tools/testbed/run.mjs store-shots --no-r2` (kept `n1_pixel_mapbox`) shoot the 7 scenes of `store-shots.json` from the real Mapbox app
  (`app/tools/testbed/lib/store-shots.mjs` is the one scene list; status bar 9:41 / 12:00 in demo mode, put back after; light theme; the saved spot is made
  through the add page at Cultus Lake, "Lindell Beach", 4 stars) into the gitignored `docs/app-integration/store/graphics/raw-phone/` with `frames.json`
  (where each map's logo + printed credit row sits). `node app/tools/store-shots.mjs --phone` frames them with the same captions and frame code into the
  gitignored `docs/app-integration/store/graphics/phone/light/<target>/`.
- Sizes: no new device. The iPhone 17 simulator (1206x2622 = App Store 6.3") is the raw for all three App Store targets: 6.9" (1320x2868) has the same shape
  (0.4600 vs 0.4603) and the card is drawn narrower than the raw, so nothing is enlarged. The Pixel emulator is 1080x2400, not 1080x1920: the Play frame is
  1080x1920 with the card fitted to its height (Play's 20 % caption cap still holds, measured).
- THE CREDITS GUARDS: a capture of a map must find the printed credit line (`map-credits-line`) with its ink border drawn in the picture (a card covered by a sheet or
  the keyboard does not count); a map picture with the grey out-of-coverage slab is refused; a composed frame is refused when a part's crop cuts the logo +
  credit row; a framed picture cut by its frame is refused. Tests: `app/tools/store-shots/phone.test.ts`.
- Per frame: see the PR description for which are phone and which stayed web.
- THE UPLOAD IS THE OWNER'S (after he looks at the pictures): `python3 deploy/staging/appstore-screenshots-push.py --shots docs/app-integration/store/graphics/phone/light --check`, then `--commit`.
  Play: the `play-phone` folder of the same set.

## Owner
- [x] 2026-12-06 — how the store pictures are made (A shoot from the phones, B web shots drawing Mapbox) → "A: Shoot from the phones".
  The shots wait for T1435 (a printed text-credit line beside the Mapbox logo): OSM says a picture must carry printed credits.
- [x] 2026-12-07 — frame 06 (search: the sheet covers the map's foot, so no logo or credit line) → "Keep as is".
- [x] 2026-12-07 — the lane's content picks (saved spot "Lindell Beach", Cultus Lake; the river frame's map part is the
  Conditions map's Change chip) → "Keep both".
- [x] 2026-12-09 — when: "you should also take the store shots too after internal release": Claude shoots the set from the
  0.12.0 Play internal build once it is up (T1411); the upload stays his.
