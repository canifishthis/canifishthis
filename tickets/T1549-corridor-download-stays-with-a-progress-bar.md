# T1549 — Download keeps the save window open and shows a progress bar

Status: DONE — dd0f876d0 (#899) 33acd2ac9 56e372080 (#894) b4bb9d323 (#1069) 5e56f3397 f7f8cd2b1 (T1626); 1.0.1: the "Waiting for Wi-Fi" shade notice is look A, resume after a restart proved

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1549 | After Download the save window stays (no jump back to the map view) and a bar shows the download going | DONE | dd0f876d0 (#899) 33acd2ac9 56e372080 (#894) b4bb9d323 (#1069) 5e56f3397 | — |

Lane N (Android keeps the download going, built): `modules/bg-download` CorridorDownloadService (dataSync foreground service) + `saver.ts` hookup +
words `CORRIDOR_NOTICE_WORDS` (proposals); Play declaration words in `tickets/T1549-files/play-fgs-declaration.md`; proof scenario
`corridor-service`. Left: the in-app bell inbox rows, the save window's bar and words (lane U), the free-space bar and Mapbox limits.

Source: owner 2026-12-13 ~02:30 UTC (rc.2, internal), verbatim: "also when you click download it currently goes back to map
view. but it should stay on the download page and show a bar showing the download happening. so user gets proper feedback."

What is wrong: Download in the satellite save window (`ui-native/src/corridors/useCorridorSave.native.tsx`) closes the window
and returns to the map; the only sign of the download is the grey pending ring (`corridor-pending`) and More > Offline maps.

What to build: the window stays after Download and shows the download's progress (the engine's pack progress: bytes or
resources done of the estimate), then a done state, then closes on the reader's own Close/Done. Cancel during the download
stops it. Failed: says so and reports (W46). Words and the bar's look are a proposal (2-4 options built in the app, phone;
shared parts only: is there a progress bar part? if not, file it with T1395).

Proof: kept devices, a real download (light, dark, text 1.3), offline after it, and a failed one (airplane mode mid-download).

## Proof (in words; no pictures in git)
- #899, Android `n1_pixel_mapbox`, scenario `t1549-proof`, run t1549-proof9 2026-12-14 (Indian River): PASS 6/6. The window
  stays after Download with its bar ("33% · 6 of 17 MB" on slowed mobile data); the bell lists the running download, then
  Saved; the water map works in airplane mode after; airplane mode mid-download says "The download stopped" in words, and
  online again it ends with Done. (Earlier runs failed only on the test bed: the emulator slows mobile data, never Wi-Fi.)
- #894, Android `n1_pixel_mapbox`, scenario `corridor-service`, run t1549-service20 2026-12-14 (Harrison River, Stave
  River), on the build with the review fixes: PASS 5/5. After Home and a swipe from recent apps the process lives and the
  service is foreground; the shade shows "Downloading Harrison River 50% · 55 of 110 MB", then "… is saved" with the app
  closed; Offline maps lists it. With notifications refused the service still runs foreground (checked in `dumpsys`), no
  notice shows, the download ends and is kept.
- #894 review (W69, one Sonnet round): fixed a retried save told "did not finish", service calls out of order, a bar left
  after an end (Kotlin lock), Play words (Wi-Fi hold, background start, 6-hour notice). Left: after Android's 6-hour
  `onTimeout` JS is not told (later updates do nothing; the end still posts its notice).

- 2026-12-14, owner verbatim, after Play refused versionCode 55 over the foreground-service permissions: "lets switch it please.
  older phones can just have the download resume when phone opens." Built: `CorridorDownloadJob` (JobScheduler user-initiated
  data transfer job, Android 14+; `setNotification` shows the same bar; Stop / end cancels it; no job on Android 13 and older:
  the download goes on while the app is open and `saver.start()` resumes it on open); the manifest has no foreground-service
  permission or service type (plugin `with-no-foreground-services`); `play-fgs-declaration.md` retired. Proof: see the PR.

## 1.0.1: the "Waiting for Wi-Fi" shade notice (B5 PR)
Built: when the Wi-Fi-only hold ends the bar, `saver.ts` tells the job `hold(words)`; `CorridorDownloadJob.hold` ends the job and posts one
notice (id 7493, not ongoing, swipeable, a tap opens the app) that goes when a download starts, the held area is removed, or an end/stop
comes. The download does not go on by itself with the app closed, so the words say "open the app on Wi-Fi". The WORDS are a
proposal (34d), four looks were built behind a build switch. PICKED 2026-12-17 (below): A. The switch and looks B-D are gone; `core`
`CORRIDOR_NOTICE_WORDS.waitTitle` / `waitText` hold A: "Waiting for Wi-Fi" + "Open the app on Wi-Fi and the download goes on."
Pictures: scenario `t1549-wait-notice`. The words promise the download goes on after a reopen: that needed T1626 (rnmapbox
`toGeometry` read only Polygon, so a restarted app could not resume a MultiPolygon pack); fixed there. Proof: on `n1_pixel_b` 2026-12-17, scenario `t1549-wait-notice`: the held download resumed after a force-stop and a
reopen on Wi-Fi and ended saved (Cheakamus River 303.9 MB), PASS 5/5 (details in T1626).

## Owner

- [x] 2026-12-17 — the Wi-Fi wait notice look (A plain / B area in the title / C paused / D not saved yet) → "A: plain (Rec.)" (2026-12-17).
- [x] 2026-12-13 — Claude's reading (the window stays; a bar with words; done state closes on Close/Done; Cancel stops and drops
  the part; a failure says so and reports; bar look and words are a proposal; closing the window mid-download keeps it going in
  the background with the grey ring, finishing in More > Offline maps; only Cancel cancels; words "42% · 18 of 43 MB"; named and
  unnamed the same) → "yes thise sounds good make sure downlaod continues if app is closed too. yes to this (If you close the
  window mid-download: it keeps downloading in the background, the grey ring stays on the map, and it finishes in More > Offline
  maps. Closing would not cancel; only Cancel does.) but it should also show in notification window.. make sure when users are
  downloaidng items too that in the download menu it shows free space bar but also how much space the selection (if user
  clicked download then) would fill up in space too. aslo make sure download space actually matches the real limits of mapbox
  (maybe use mapbox function to determine if they are near tile limit)"
  Build: (1) the download keeps going when the app is closed (background, Android and iOS) and shows in the phone's
  notification shade with its progress; (2) the save window shows a free-space bar with the selection's size marked on it
  (what Download would fill); (3) the space and limits shown are Mapbox's real ones: read the SDK's own estimate and its
  offline/tile-region limits (docs first: tile count or disk quota), warn when near them, never let a download start past
  them. Each new look or word is a proposal (AGENTS 34d).
- [x] 2026-12-13 — rc.3 without T1549, or wait for it? → "we want this all in rc3. we are trying to get this ready for prod" (2026-12-13). rc.3 waits for T1549 (only the T1474 data rebuild comes after rc.3).
- [x] 2026-12-13 — Download when the app is closed (Mapbox downloads only while the app runs; Android can keep it going with a foreground service + notification; iPhone gets ~30 s, nothing once swiped away). Options: Android full + iPhone resume / both resume on open / Android full + iPhone "paused" notice → "android full, iphonee resume (also show in the bell inbox in app as it is happening)" (2026-12-13).
  Build: Android: a foreground service keeps the download going after the reader leaves or closes the app, progress in the notification shade, a done notice; asks notification permission once (Android 13+); the owner files Play's foreground-service (dataSync) declaration, Claude prepares the words. iPhone: keeps going while open, continues by itself when the app opens again; the save window says so in one plain line. Both: the download shows in the in-app bell inbox while it runs (progress), and its end. Research: tickets/T1549-files/research.md (Mapbox 11.33 TileStore regions, 750 tile-pack cap, progress already in corridorPacks.ts packStatus, free space via Paths.availableDiskSpace).
- [x] 2026-12-13 — Android, the reader says NO to notifications: keep downloading (only the shade notice is hidden) or resume like iPhone? Owner first asked "if the user doesnt approve notifications for android then it should just do resume like iphone?"; told that Android still runs it without the notice, he picked → "Keep downloading (Recommended)" (2026-12-13). One path: the download keeps going; bell inbox and More > Offline maps show it.
- [x] 2026-12-13 — Q1, the download view in the save window (pictures: A thin bar / B big percent / C ten blocks / D coloured frame / Today; same words in each; the Android notification words "Downloading Fraser River" / "42% · 18 of 43 MB" / "Fraser River is saved" + "You can use the satellite map with no connection." / "The download did not finish" + "Open the app to try again." stand unless noted) → "A thin bar (Recommended)" (2026-12-13; no change noted to the notification words).
- [x] 2026-12-13 — Q2, the space card with this save marked (A whole storage / B free space only / C two headed bars / D figures first / Today; near-limit warning at 92 %; Download refused past the 750-pack limit) → "A whole storage (Recommended)" (2026-12-13).
- [x] 2026-12-14 — A download held for Wi-Fi (the "Wi-Fi only" setting on mobile data) stops the foreground service, so the
  shade shows no "Waiting for Wi-Fi" notice; the bell and More > Offline maps say it waits. Add a shade notice? Default (built):
  no shade notice. Also seen: ended rows stay in the bell until the app restarts (default: leave as is). → "Yes, in 1.0.1" (2026-12-16, T1606): the shade notice is built in 1.0.1.
