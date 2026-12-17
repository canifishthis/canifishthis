# T1386 — Mapbox usage warnings through the feeds worker, long before any charge (after the trial)

Status: IN PROGRESS — Claude part DONE (phone proof 2026-12-13, #893); owner SIGNED the privacy page and the data-safety change 2026-12-13; left (owner): click the Play Data safety change (Device or other IDs: required) before production

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1386 | Mapbox usage warnings through the feeds worker, long before any charge (after the trial) | IN PROGRESS | feat/T1386-mapbox-usage-guard | Claude part done (phone proof 12-13); owner signs privacy page + store data-safety |

Release: this release
Affects: both apps

Source: owner 2026-12-03, in the T1155 chat, verbatim: "we need to make sure we build in protections for over usage
that would notify me long before through the worker. this is an after trial task". Related: T1155 (the trial and its
token plan), `app/workers/feeds/` (the worker), `FEED_NOTIFY_URL` (how the worker already tells the owner, AGENTS 64).

## Why
Mapbox has no spending cap: "Mapbox does not provide the ability to cap your monthly billing", and its usage emails
"never pause your service" (Mapbox accounts FAQ, read 2026-12-03). A public token cannot be locked to our app ids,
so a token pulled from an APK spends on the owner's card. The free tier is 25,000 monthly active users on the phone
SDK, then $4 per 1,000.

## Work
1. Find what usage a program can read (a Mapbox usage or billing API and its token scope, or none). If there is none,
   the worker counts it itself: the app's map starts per day per install, sent with the feed requests it already makes.
2. The worker checks the count on its own schedule (no GitHub cron) and tells the owner through `FEED_NOTIFY_URL` at
   set marks well under the free tier (proposal: 25 %, 50 %, 75 % of 25,000 a month), once per mark per month.
3. A kill switch the owner can pull without a release: the app asks the worker whether it may ask Mapbox for tiles;
   on a no it stops (satellite off; our layers and basemap still drawn from the phone's own files, never a blank map).
   Deleting the token is the last resort and must end the same way.
4. Tests with the worker's (feeds-worker-ci gates every deploy).

## Acceptance
The owner gets a warning at each mark in a staging run with a fake count, and the kill switch turns the Mapbox map off
on a test build. Severity: cost guard. Size: M. Owner: the marks, a yes on the kill switch's wording.

## Owner

- [x] 2026-12-11 — Sign the new privacy page section "Counting map users" and the store data-safety purpose (W69). Asked 2026-12-13 (privacy section as in app/tools/seo/html.ts "Counting map users (phone app)"; Play Device or other IDs, our copy OPTIONAL → REQUIRED, purposes App functionality + Analytics) → "Sign both (Recommended)" (2026-12-13). docs/play/data-safety.md row updated; the owner clicks it in Play Console before production.
- [x] 2026-12-11 — How the worker counts map users (Mapbox has no usage API a program can read): ticks with no id /
  a random install id / ticks with lower marks → "Random install id". So the privacy policy and the store data-safety
  answers change (a sensitive change, W69). Marks stay at the 25 / 50 / 75 % default.
- [x] 2026-12-11 — What the kill switch does on phones (Mapbox bills a monthly user for VIEWING a map, not only for
  its tiles) → "could we have a certain number of certificates or something that r2 gives out to downloads (each new
  download) we can manage that lets us know how many have been installed and if it gets dire straiughts we could block
  map loading all together with that? later we could add maplibre fallback or something but that seems bloated unless
  it becomes an issue. idk what doi you think?" Claude's proposal back (the install id is the certificate; steps:
  satellite off, new installs get no map, all maps paused; offline keeps the last answer) → "Three steps (Recommended)":
  1 satellite and offline saves off; 2 new installs get no map, current users keep theirs; 3 all phone maps paused with
  a short "Map is paused" notice, rules / lists / water pages still work. No MapLibre fallback until needed. The
  notice is a look: proposed in the app first (AGENTS 34d).
- [x] 2026-12-11 — The paused-map look (proposal/0121-rest, web pictures: A card / B top bar / C words + list) → "a
  card but also maybe we should say it is to avoid costs on my end for the free app". A, the card, with a reason line
  about keeping the free app's costs down. Words (two lines / three lines / free first) → "Three lines": "The map is
  paused." / "Maps cost us money when many people use them. We paused it to keep this app free." / "Rules, lists and
  water pages still work." Step 2 (new installs): first line "This app has no map for now.", the rest the same. The
  card hides the Key and fish buttons. Built by the 0.12.1 rest chat on lane D's seam, phone pictures after.

## Built
2026-12-11, PR T1413-picked-looks: the card is `PausedMap` (ui-native, exported; `step: 2 | 3`), words
  `PAUSED_MAP_WORDS` in core, tests. Not wired in: the state and the MapScreen / water-page wiring belong to the worker lane.

2026-12-11, lane D: `PausedMap` wired (step 2 card for an install with none, step 3 for everyone) on every phone map (`MapScreen`, `MiniMap`); the Key chip and the Runs species legend are hidden while held; the placeholder `MapHeldNotice` and its words are gone.

## Work notes (2026-12-11, lane D)

- Worker `app/workers/feeds/src/mapguard.ts`: `POST /map/start {id}` (install id = the app's existing random one, 16 hex) counts
  distinct installs per UTC month (salted hash markers, REPORT_SALT required: no salt = 503); hourly cron `20 * * * *` tells the
  owner at 25 / 50 / 75 % of 25,000 through the outbox (email, else FEED_NOTIFY_URL), once per mark per month; the switch is
  `POST /run/mapguard?step=0..3` (Bearer RUN_TOKEN, no release). Kept: id hash + month; markers 3 months, ids 400 days unused; never backed up.
- App: `@app/core` mapGuard (steps, words), `@app/data` createMapGuard (asks, keeps the last answer), `apps/mobile` MapGuardRoot,
  `@app/map` guard context + `Map.native.tsx` (held: no Mapbox view made; `MapScreen` / `MiniMap` show `PausedMap` through `useHeldStep`, the Key chip and the Runs species buttons hide). Step 1 turns satellite (useMapColouring)
  and new offline saves (useCorridorSave) off.
- Privacy page (`app/tools/seo/html.ts`) and `docs/app-integration/store/privacy-labels-draft.md` say what the id is and why (W69 sensitive).
- Not done: deleting the Mapbox token is not seen by the app (pull step 3 first so the notice shows); staging deploy and emulator proof.

- [x] 2026-12-11 — Q1 (which id, step 2, which month) → "existing id" (A: the app's existing install id; UTC month as built; step 2 as built). His follow-up, verbatim: "question how will they be removed after removing app? basically need to keep track of monthly users and also installs? or do we just each month give people access on a by deman dbasis idk"
  - Answer: the count is per month (a phone that stops opening the map drops out the next month; month markers are deleted after 3 months), and the seen-install record exists only for step 2 and ages out after 400 days unused, so an uninstall needs no removal.

## Known limit (review 2026-12-11)

The worker takes any well-formed id from anyone, so someone can post random ids: up to 5,000 asks an address a day and 1,500 NEW installs a day from everyone (the cap marks the day and tells the owner "new map installs"). That can fake a 25 % mark in about 4 days, or fill a day's cap so real new installs are refused for that day (they ask again; a phone that has shown the map keeps it). If a mark looks wrong: read the count with `POST /run/mapguard` (no step), look at the day's new-install cap warning and at `private/mapguard/months/<month>/` growth per day, and do NOT pull step 2 or 3 on a count that jumped in one day. The count is also an upper count: it counts installs that asked (app start or return to front), not only those that opened the map, so it can sit above Mapbox's own number. Saved offline satellite areas stay viewable at step 1 and up; only NEW saves stop.

## Staging proof (2026-12-11, lane D; staging only, no prod)

- Deployed origin/main d132af5d5 with `deploy/staging/feeds.sh` (suite green, then deploy, then every job ran: gauges, dfo, inseason HTTP 200). Version cca9d120; the cron list on the worker includes `20 * * * *`.
- Switch via `POST /run/mapguard?step=N` (Bearer run token): step 1, 2, 3, 0 each answered `step` and `stepIs` ("satellite and offline saves off", "new installs get no map", "all phone maps paused", "everything on") and the no-step read gave step 0 back; no token gave 403.
- Fake count: 18,750 empty month markers planted in the staging bucket (`private/mapguard/months/2026-12/`, names `0000fa4e...`), read back as count 18,750 / 75 %. The hourly cron at 20:20:44 UTC told all three marks: the owner outbox (`private/feeds/notify/state.json`, read with rclone) holds `mapguard:2026-12:25`, `:50`, `:75`, told 20:20:44, nothing pending, and `private/mapguard/count.json` read count 18,752 with marks [25,50,75] (2 real staging installs had asked). The next cron, 21:20:45, counted 18,753 and told nothing new: the three told stamps are unchanged. The mark mail goes to the owner's staging address (email channel), so three staging mails exist; I did not open the mailbox.
- Cleaned: the 18,750 planted markers deleted; a read gives count 3 (real staging installs), step 0. The three told keys stay in the outbox ledger (harmless; they age out in a year).
- Emulator proof of PausedMap at step 3: skipped. The heavy pool was full with other chats' jobs and had `paused-android` / `paused-ios` jobs queued from another chat for over 30 minutes; PausedMap's wiring is covered by `PausedMap.wiring.test.tsx` and `Map.guard.render.test.tsx`.
- Note: the check only runs on the hourly cron, so a mark cannot be forced on demand; the run route reads the count only.

## Phone proof (2026-12-13; staging only, no prod)

- Build: origin/main 32a7bbbe4, a fresh test-bed APK reading the STAGING feeds worker, on the second emulator `n1_pixel_b` (port 5584, lock slot 4), one heavy.sh job, scenario `paused-map` (`app/tools/testbed/scenarios/paused-map.mjs`, not in `all`). The run token was read from the gitignored `app/workers/feeds/.run-token` by the scenario and never printed.
- Step 3: `POST /run/mapguard?step=3` answered "all phone maps paused", a read gave 3; the app was cold-started and pulled it (the pull works). Every phone map showed `PausedMap` (`map-paused` found on screen), light and dark: the Map tab, a water's Facts mini map (Coquitlam River), the water's Map view.
- Back: `?step=0` answered "everything on"; the app was cold-started again and the real Mapbox map came back on the Map tab and the Facts mini map. After the run a no-step read gave `step 0`, "everything on" (count 42, free 25000, marks none).
- Finding (not a blocker, no change made): in the Facts mini map the paused card is clipped by the short map area: the title "The map is paused." and the first line of the reason show, the rest of the reason is cut at the map's bottom edge (`paused-facts-light.png`, `paused-facts-dark.png`). The Map tab and the water Map view show the whole card. A look fix for the mini map would go through the ui-change flow (owner picks).
- Pictures (downsized to 540 px wide for the docs picture budget) in `tickets/T1386-files/`: `paused-map-tab-light.png`, `paused-map-tab-dark.png`, `paused-facts-light.png`, `paused-facts-dark.png`, `paused-water-map-light.png`, `paused-water-map-dark.png`, `paused-back-on-map-tab.png`, `paused-back-on-facts.png`.
- Left for the owner: sign the privacy page 'Counting map users' and the Play data-safety answer.
