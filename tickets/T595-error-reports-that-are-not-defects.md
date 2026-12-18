# T595 — Error reports that are not defects stop arriving as errors

Status: IN REVIEW — b1f252e7c, 5af74464c, 40d8abb75 (no Play service is a known state; test-bed builds tagged; the worker classes each crash kind). The worker change is deployed (staging 2026-11-12, production 2026-11-18); the emulator-install leftovers were done in T603 items 5-6 (46afd5ad1). The acceptance read is `GET /crashes`, which answers 403 without the RUN_TOKEN (checked 2026-11-20 on staging and production; the lane may not read the token). owner: see ## Owner: he (or a session he gives the token) runs the two curls and records that a fresh emulator install files no error kind and the unflagged list shows only defects.

Holds the crash-kinds-awaiting-a-verdict family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T595 | Error reports that are not defects stop arriving as errors (no Play service, test bed untagged, network, old app) | IN REVIEW — owner: see ## Owner | b1f252e7c 5af74464c 40d8abb75 | worker deployed; leftovers done in T603 (46afd5ad1); /crashes needs the run token: the owner's two curls; plus T596, T1005, T1055, T1094, T1195, T1402 (merged) |

Release: this release
Affects: both apps

Source: worker `GET /crashes` read 2026-11-10 (40 kinds since 10-29). Owner: "get feed worker reports and errors and make
sure all are covered."

## Done (b1f252e7c, 5af74464c, 40d8abb75; worker deployed staging 2026-11-12, production 2026-11-18)
- "Failed to check for updates: Failed to bind to the service" (kind 8316104d, 11 installs, the test bed emulators with
  no Play Store): "no Play service" is a known state, not a failure (the own-version check, T390).
- Test bed installs tagged test (T291 tag; `SecurityException: Unsupported path /data/local/tmp/…`, 44215092); the
  emulator-install leftovers in T603 items 5-6 (46afd5ad1).
- The worker gives each kind a `class`: `defect` / `network` / `expected` (old app meeting a newer release, no Play);
  `GET /crashes` lists defects by default, the digest counts the others in one line. Nothing is dropped.
- T1005 (lane L5, 2026-11-22) added a `crawler` class and more EXPECTED / NETWORK patterns: T1005 "Done".

## Left
- The acceptance read: `GET /crashes` answers HTTP 403 without the bearer RUN_TOKEN (checked 2026-11-20 on staging and
  production); the lane may not read the token: the owner's two curls (## Owner).

## Acceptance
- A fresh emulator install with no Play Store files no error kind.
- `GET /crashes` with no flags shows only kinds that need a fix.

Depends: —. Size: S–M. Owner: no.
## Owner

- [ ] 2026-11-19 — Run the feeds worker's `GET /crashes` on staging (`https://bc-fishing-feeds-staging.horvath-dawson.workers.dev`) and production (`https://feeds.canifishthis.ca`) with your RUN_TOKEN (Claude may not read it): `curl -H "Authorization: Bearer $RUN_TOKEN" "<worker>/crashes?since=2026-11-09"`. Look for only `defect` kinds and none from the 11-19/20 emulator installs; tell Claude (or give a session the token).
- [ ] 2026-11-19 — In the same `/crashes` read as T595, check that kind 4219b587 (`.sqlite.part`) has not come back on builds from 0.7.3; tell Claude. (from T596)

## Merged in 2026-12-04 (T1412)

Owner 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T596 — A release download fails with "NoSuchFileException … .sqlite.part" (from T596-download-part-file-missing.md)
- Status when merged: IN REVIEW. Built 845734782, ae308c372 (release install and prune run one at a time; the queue has no swallowing catch). Not reproduced.
- What it was: kind 4219b587, once, owner phone (install c909e605), 0.7.0 build 22, 2026-11-09 23:07 UTC, release r-d14bdb180f55: `java.nio.file.NoSuchFileException: …/release/r-d14bdb180f55/water-a8aca53ad7f4.sqlite.part`. The `.part` file was gone when the download went to finish it (likely two downloads of one file at once, or a cleanup removing `.part` files while a download runs; T446 fixed the unawaited write/move, this is another path).
- LEFT: the acceptance read. `GET /crashes` answers 403 without the bearer RUN_TOKEN (checked 2026-11-20, staging `bc-fishing-feeds-staging.horvath-dawson.workers.dev` and production `feeds.canifishthis.ca`; the lane may not read the token). The owner's two curls (same read as above): `curl -H "Authorization: Bearer $RUN_TOKEN" "<worker>/crashes?since=2026-11-09"`; record that kind 4219b587 is absent on builds from 0.7.3. His open line is in `## Owner`.
- Acceptance: the reproduction no longer files the error; the update finishes. Size S.

### T1005 — Production crash reports 2026-11-15 → 11-22: about 20 kinds no ticket names (from T1005-production-crash-kinds-untriaged-1122.md)
- Status when merged: IN PROGRESS. Triage recorded 2026-11-22 (lane L4) of `GET /crashes?since=2026-11-15` (20 kinds, all class defect). Depends T595 (classes).
- Finding: one install, `a916f6f81cd61f75`, is a search engine's page renderer, not a reader (pinned clock 00:00:00-04 UTC, one install id over 4 days and web versions 0.8.1 → 0.8.5, cached manifests of pruned releases, lands on the SEO `/water/` pages): 11 of the 20 defect kinds (202 of 220 reports): PMTiles "Wrong magic number" `c920e3c59673b7ec`, tile parse `be0617731470214c`, the `HTTP 404` kinds `3d5ded1b72ff865f`, `2c766955748940d9`, `77d7b2f24fd83f8a`, `f6d0af3f051de23a`, `b5804f0e35787dbe`, `bb863fcb6535d696`, `f9bf618550381745`, `1359978074f322d3`, AsyncRequireError `240b0d41d6fc2c88`. A READER's tab open across two releases or a site deploy would meet the same 404s: T1016.
- Built: app fixes 127296a64, fe477309b (no-WebGL says why and reports one `MapUnavailable`; `useMarks` cleanup on a removed map, `markers.ts`; the day limit's 429 kept and resent at next start, sends spaced >= 1.1 s). Worker classes, lane L5 PR #39 (3452aae26, dc338949b; `app/workers/feeds/src/crashes.ts`): `crawler` class (platform `web (crawler)` / `web (automated)` or crawler User-Agent kept only as a verdict; per-kind count), EXPECTED += `/Failed to initialize WebGL/` and the day limit's 429, NETWORK += `/no whole file in \d+ ms/`, `/^update: .*Unexpected end of JSON input/`, `/The source image could not be decoded/`; the gap 429 and `HTTP 404 for …/app/android/play/` (T1014) stay `defect`. Kinds stored before keep their old class until they age out (90 days). Staging runs 9b90767a4.
- Other kinds: Play update check 404 `804e01a3d7d4fd97` → T1014; `this.expression.evaluate is not a function` `f529f96593774436` and iOS "Unable to open URL" `7db2e9aa9ab7dbbc` → T1017 (locate with T1008's source maps); gauge page `cards/08GA043.json` 404 `26c207729b758da7` transient, resolved.
- LEFT: (1) new kind `9621cbcdb5053a66` (1, web 0.8.5, route map, read 2026-11-22 23:00): `SyntaxError: Unexpected end of JSON input` at `JSON.parse` inside a `Promise.all` of the boot reads, a cut response body, same cause as `5588b32d5eacc9e3` but without the `update:` prefix, so the NETWORK pattern misses it. Decide and build: the app names the file in the message (no bare JSON.parse error), the worker classes it network. (2) Then a `GET /crashes` read that lists only T1014/T1016/T1017's kinds.

### T1055 — A new production crash kind on 0.8.5: `TypeError: Cannot read properties of undefined` (from T1055-prod-crash-undefined-read-085.md)
- Status when merged: OPEN, nothing built. Kind `fe6313a53dca22c6`, 2 reports, last 2026-11-23 06:40Z, app 0.8.5 (read by `pipeline reports`, planning chat 2026-11-24); arrived one second before `9e825d06c018b12a` ("The source image could not be decoded"), so possibly the same session.
- LEFT: (1) read the kind's stack from the worker (`GET /crashes`, read-only) and map it with the 0.8.5 source maps (T1008); (2) say whether 0.9.0 already fixes it, if not fix it or class it (`expected` / `network`) with the reason; (3) write the verdict into T1005's table so the kind is cited. Acceptance: the kind is cited by a ticket with a verdict; a fix has a test that fails without it. Severity medium; release 0.9.2 (0.9.1 if the stack shows a defect still in 0.9.0); Sonnet; S.

### T1094 — Android: the system ended the app for low memory while it was in the foreground (from T1094-low-memory-exit-foreground-085.md)
- Status when merged: OPEN, nothing built (0.10.1; watch for it on 0.9.0 first). Staging worker kind `9588028ebf260364`, 1 report, 2026-11-24 22:20Z, app 0.8.5: "NativeExit LOW_MEMORY while foreground, 118 MB in use: [UNDELIVERED BROADCAST] Can't deliver broadcast". Two seconds later the same install sent `804e01a3d7d4fd97` (HTTP 404, T1005 / T1014): it restarted straight away.
- LEFT: (1) read the exit record's detail (`GET /crashes`, read-only): device, Android version, screen, memory trend if held (118 MB is small for a map app, so the phone was probably short of memory); (2) say whether 0.9.0 changes it (pinned MapLibre build is 20-32% cheaper, T420's line): watch for the kind on 0.9.0 for two weeks first; (3) only if it recurs on 0.9.0: measure the app's memory on the low-memory emulator profile over the report's path and ticket the largest holder. Acceptance: the kind is cited with a verdict (device-side, or a defect with its own fix ticket). Severity low; release 0.9.2 (steps 1-2); Sonnet; S.

### T1195 — Crash 3457ab5cac8b9cc7: InvalidStateError "The database connection is closing" (0.9.0) (from T1195-crash-database-connection-is-closing.md)
- Status when merged: OPEN, scope to confirm, nothing built. Production kind `3457ab5cac8b9cc7`, app 0.9.0, first read by `pipeline reports --since 2026-11-25` (planning chat 2026-11-26; feedback log F53). Same family as T1092 (`Database deleted by request of the user`) and the old staging kind `database connection is closing` that T1057 item 1 still has to class.
- LEFT: (1) read the stack and platform from the worker (`GET /crashes`, read-only): which store was open (settings, saved spots, release cache), web or phone; (2) if a store closes under a pending read or write, handle it as T1092 does: reopen once, or show the failure, no silent fallback; (3) if it is browser noise the app cannot act on, class it `expected` in the worker's kinds and say why; (4) cite the id in T1057's table. Acceptance: a stack read, and either a test that fails without the fix or a class with the reason; `pipeline reports` no longer lists it as NEW. Severity low-medium; Sonnet; S.

### T1402 — Android ended the app for CPU use in the background: the shared UI's polls never stop there (from T1402-pause-polls-in-background.md)
- Status when merged: OPEN, next release. Built `ba96d0f17`, `9f6c2b395`. Production kind `2dc5e89461ea7cdd` (class defect, 1 report, install `6350b678775de1ca`, app 0.11.0 build 50, 39f47bc, android 37): "NativeExit EXCESSIVE_RESOURCE_USAGE while background, 171 MB in use: [EXCESSIVE CPU USAGE] excessive cpu 7250 during # dur=# limit=2"; exit 2026-12-04T00:21:47Z, sent at next start. No stack. Owner 2026-12-04: "yes file the ticket and fix it".
- Cause (from the code, not device-confirmed): about 2.4% CPU in a 5-minute window against the 2% limit, a small steady load after the app left the screen: `usePoll` (`async.ts`; sync check `sync.ts`, conditions colouring `conditionsColour.ts`, gauge reading `hooks/gauge.ts`, every 5 min; in-season notices hourly), `useNetBps` and the download meter (`net.ts`, 2 s), the imagery probe (`imagery.ts`), the Runs play step (`runTiming.ts`, 650 ms).
- Built: `ba96d0f17` `frontInterval` (`frontTimer.ts`): runs only while the app is at the front, stopped by `appBecameInactive`, restarted by `appBecameActive`, a due beat fires once on return; `usePoll`, `net.ts`, `imagery.ts`, `runTiming.ts` use it; a scan test fails on a bare `setInterval` in `packages/ui/src` (`feedVersion.ts` keeps its own gate). `9f6c2b395` (review): `useResumed` reports a background start at mount (`"unknown"` counts as the front); the gauge beat waits for the front. Not changed: `useBcToday`'s per-minute clock read; every overdue poll fires together at return; the map's native render loop in the background was not measured (measure it if the kind returns on the release carrying this).
- LEFT (Claude): gate, PR, merge; then watch `GET /crashes` two weeks after the release ships (acceptance: no shared-UI interval runs in the background (tests); the kind does not come back). Severity medium; Opus (main chat); S.
