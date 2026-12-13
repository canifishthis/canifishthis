# T1549 research (2026-12-13), read-only

Spec: tickets/T1549-corridor-download-stays-with-a-progress-bar.md. Download keeps the window open, shows pack progress
(bytes/resources of estimate), done state, closes on reader's Close/Done; Cancel stops; failure says so and reports (W46).
Bar look = proposal (AGENTS 34d), phone only; shared progress part? else file with T1395 (existing `Meter` at ui-native/src/corridors/native/Meter.tsx is local to corridors).

## 1. API in use
- @rnmapbox/maps 10.3.19 (app/packages/map/package.json:20, apps/mobile/package.json:26); native Mapbox Maps SDK 11.33.0 both
  platforms (apps/mobile/app.json:29 RNMapboxMapsVersion). Patch app/patches/@rnmapbox__maps@10.3.19.patch.
- Despite the JS name "offlineManager"/pack, 10.3.19's native module RNMBXOfflineModule uses TileStore tile regions
  (Android .kt: tileStore.loadTileRegion, startLoading; iOS .swift: tileStore.loadTileRegion). App wraps it directly:
  app/packages/map/src/native/mapbox/corridorPacks.ts:127-135 (NativeModules.RNMBXOfflineModule), create :101-107,
  style satellite-v9 (:27). Store/driver: ui-native/src/corridors/native/saver.ts (progress tick 500ms :33, save :134-147,
  stop :148, failed :90-96). Hook: useCorridorSave.native.tsx download() ~:194-203 does `setOpen(false); void saver().save(c)` = the bug.
- Limits (Mapbox docs, android/ios .../maps/guides/offline/concepts + manage-offline-data):
  * cumulative unique TILE PACKS across regions <= 750 ("SDK will not load tile regions if it would lead to exceeding"). Not tile count, not per-account in SDK docs.
    Packs: z0-5 ~1.4K tiles, z6-10 ~341, z11-14 ~85, z15-16 ~320; zoom range snapped to bands.
  * disk: TileStoreOptions.diskQuota default unlimited; if set, store refuses new data past it. Ambient cache default 1 GB, separate.
  * TileRegionErrorType: CANCELED, DOES_NOT_EXIST, TILESET_DESCRIPTOR, DISK_FULL, TILE_COUNT_EXCEEDED ("region contains more tiles than allowed"), PARTIAL_LOAD, OTHER.
    750-pack refusal -> likely TILE_COUNT_EXCEEDED (inference, unverified). Surfaces via rnmapbox error event (saver `failed`).
  * Mapbox ToS forbids bypassing the tile limit; rnmapbox doc setTileCountLimit is legacy API, not backing 10.3.19 native.
- Estimate: SDK has TileStore.estimateTileRegion(id, loadOptions, estimateOptions, progressCb, finishedCb) (storage + transfer size),
  but RNMBXOfflineModule does NOT expose it (would need a native patch/Expo module). App already has its own estimate:
  core corridorEstimate / corridorFit (app/packages/core/src/corridorSave.ts, corridors.ts) used by SpaceCard. Current usage:
  saver.start() lists regions (corridorPacks.list -> bytes); store holds bytes per corridor. Recommend: keep own estimate as the
  "of 43 MB" total, no native change. Unverified: estimate result field names.

## 2. Progress
- Native event payload (rnmapbox .kt:423-474, same iOS): name, state, percentage (null if required=0), completedResourceCount,
  requiredResourceCount, completedResourceSize (bytes), erroredResourceCount; throttle default 300ms. Already parsed by
  corridorPacks.ts packStatus :77-84 -> PackStatus{bytes, progress 0-1, required, completed}; saver puts bytes+progress in store.
- "42% - 18 of 43 MB": percent = progress (resources done/required); MB done = bytes/1e6 (completedResourceSize);
  total MB = own estimate (corridorEstimate) OR bytes/progress once progress>~5% (pack sizes vary per tile, so the SDK's byte
  total is unknown up front; label the total "about"). No new native work. Note required count can grow while tilesets resolve.

## 3. Background / closed app
- Mapbox docs say nothing: guides only suggest "consider implementing background downloads". loadTileRegion runs in-process
  (returns Cancelable); no documented OS background session. Assume it stops when the process is killed; on Android it can be
  killed shortly after backgrounding; on iOS suspended ~30 s after backgrounding. Re-calling loadTileRegion with same id loads
  missing resources (resume): saver.start() already resumes regions listed not-done (saver.ts:131-132). So today: "goes on when app reopens".
- Android option: foreground service + ongoing notification with progress (needs a service type dataSync, FOREGROUND_SERVICE
  + FOREGROUND_SERVICE_DATA_SYNC + POST_NOTIFICATIONS permissions; Android 15 dataSync has a ~6 h cap). Library facts:
  Notifee ARCHIVED 2026-04-07, "no longer actively maintained" (github invertase/notifee) -> do not adopt. Its recommended
  fork react-native-notify-kit unverified. expo-notifications (already in app.json:30, SDK 58) documents no progress bar / foreground
  service. expo-background-task = WorkManager/BGTaskScheduler, deferrable, >=15 min, wrong tool. react-native-background-actions
  and background-downloader NOT verified (a downloader lib can't drive Mapbox TileStore anyway).
  So a progress notification needs either a small custom Expo native module (Kotlin ForegroundService, a config plugin like the
  existing apps/mobile/plugins/*.js) or an unverified lib. iOS: no way to keep Mapbox TileStore running in background beyond the
  short beginBackgroundTask grace (UIApplication.beginBackgroundTask, ~30 s); BGProcessingTask is deferrable/unreliable. Recommend:
  do NOT promise background download in T1549; show "keep the app open" line, rely on resume-on-open. Background = separate ticket.
- Not in T1549 spec (spec asks only for in-window bar); no UIBackgroundModes/foregroundService in app.json/app.config.js today.

## 4. Free space
- Already done: useCorridorSave.native.tsx:26 `import { Paths } from "expo-file-system"`, :93 `Paths.availableDiskSpace` (expo-file-system 58.0.11,
  pinned app/package.json:94; totalDiskSpace also). No new package. SpaceCard.tsx shows it via corridorFit.

## 5. Build plan (size: M, ~1 lane, 1 day; plus proposals round 2-4 looks)
Files:
- useCorridorSave.native.tsx (OVERLAPS T1545 area: ui-native/src/corridors/*): download(): don't setOpen(false); keep `saved id`
  in state; render progress view for that corridor from the store (useSyncExternalStore on CORRIDORS already imported); Close/Done button;
  Cancel -> saver().stop(id) then close; failed -> words + reportFailure already in saver.failed.
- useCorridorSave.d.ts (OVERLAP), useCorridorSave.web.tsx (OVERLAP, likely untouched: web has no corridors).
- new native/DownloadProgress.tsx (OVERLAP dir) using Meter.tsx (or a shared bar if T1395 provides one; propose 2-4 looks).
- core words: corridorSave.ts words + progress VM (percent, "18 of 43 MB", about-total from corridorEstimate) + tests (core/src/corridorSave*.test.ts).
- Maybe store: saver.ts already carries bytes/progress/state; maybe add `estimate` bytes on Corridor record (core corridors.ts) so total survives; else take it from corridorEstimate at click.
- Tests: useCorridorSave.native.test.tsx (OVERLAP) update: window stays, bar updates, cancel, failed; saver.test.ts unchanged unless states added.
- NOT touched: pickWait*, usePickSave*, route.ts reach views, WaterMapView/useWaterMap (T1545's other files) except if download() is reached from pick path: usePickSave.native.tsx calls the same window, so check no setOpen(false) assumption there.
Native deps/config: none for the in-window bar. (Background notification = new Expo native module + plugin, out of scope.)
Risks: (1) merge conflict with T1545 in useCorridorSave.native.tsx/.d.ts (T1545 makes save work for unnamed streams = changes `w.item` keying, id `${w.item}-...` at download()); sequence T1549 after T1545 merges or branch on it. (2) owner effect `[item]` resets open/state when another water opens; window must survive that. (3) progress null at start; required count grows; total unknown -> use "about". (4) Wi-Fi-only: saver pauses to "waiting-wifi" -> bar must show waiting state. (5) replaced-part removal and pause-cancel errors already filtered in saver. (6) 750-pack cap / DISK_FULL surface as failed with raw message; map to plain words (ESL rule). (7) UI proposals required, ui agent type, both-engines rule N/A (web has no corridors).
Proof: kept devices n1_pixel_mapbox + n1_iphone_mapbox, light/dark/text 1.3, airplane-mode mid-download.
