# T1009 — Android: lift Play's "DEX code optimization" score from Low; measure all three categories every build

Status: IN PROGRESS — lane L1, branch perf/T1003-r8-release (6f0be8f4d, c34b990ba): the build prints R8's three
scores and fails on a -dont* pass or under the floors (70/70/70; measured 72.0 / 72.3 / 72.5); no library rule narrowed
("Measured" below); left (Claude): the independent review and merge, Play's figures and the card's word after the
0.9.0 Play internal build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
|  T1009 | Android: Play "DEX code optimization: Low": measure optimization / shrinking / obfuscation every build, narrow broad library keep rules, floors in a build check (after T1003) | IN PROGRESS — L1 perf/T1003-r8-release: scores + floors in the build; left: review/merge, Play's figures | 6f0be8f4d, c34b990ba | owner 2026-11-22 (Play Console card) ; plus T1003, T1027 (merged) |

Source: owner 2026-11-22, pasting the Play Console card verbatim: "DEX code optimization — Low — Optimize your scores to
improve your memory usage and overall performance for your users. Learn more", with "we want to make this better?
new ticket".

## What
T1003 turns R8 on for every release build and uploads the mapping (Play's "Obfuscation (1%)"). This ticket: Play scores
**optimization, shrinking and obfuscation**; get a good score, and a build that prints the three numbers before Play
does. Low because every production AAB since 0.8.x shipped with R8 off (`plugins/with-no-minify.js`, T250 / T749).

## Done (lane L1, branch perf/T1003-r8-release, 6f0be8f4d, c34b990ba)
- `app/tools/r8-report.mjs check`, wired into `build-apk.sh`: reads `BUNDLE-METADATA/com.android.tools/r8.json` from the
  AAB (the file Play reads since AGP 8.10; AGP 9.2.1, R8 9.2.14); score = 100 minus `stats.noOptimizationPercentage` …;
  fails on `-dontoptimize` / `-dontshrink` / `-dontobfuscate` in the merged `configuration.txt`, on no `proguard.map` /
  no `r8.json`, and under `FLOORS` 70 / 70 / 70 (Play's alert line is 25); prints the "Code shrinker (R8): on;
  optimization …" line for the build output and the Play email.
- Measured, this head R8 ON (arm64, staging env): AAB 39.46 MB (−2.10), APK 58.06 MB (−7.44), DEX 7.92 MB (1 dex, −74%
  vs 30.41 MB); **72.0% / 72.3% / 72.5%**; 6,909 of 8,661 classes renamed; boot "Code" memory 46.1 MB (T749: 70.6 MB R8
  off). 0.8.5 production AAB (versionCode 43, R8 off): Play obfuscation 1%.
- What keeps the other ~28% (`r8-report.mjs rules`): only LIBRARY consumer rules, largest `expo.modules.notifications.**`
  (279 classes / 2,028 members), `io.github.expo.modules.v2.**` (199 / 1,700), `com.facebook.react.bridge.**` (157 /
  1,262), `io.legere.pdfiumandroid.**` (110 / 1,320), `com.horcrux.svg.**` (54 / 1,524), `org.maplibre.geojson.**` (43 /
  421). None offers a narrower switch: narrowing means AGP `optimization { keepRules { ignoreFrom(...) } }` and
  re-stating by hand, each walked by a bench; not done at 72% (owner question in the report). Our own
  `r8-keep-rules.pro` is already narrow (7 rules). Never drop a rule the T749 benches proved needed (Room `<init>()` is
  the T250 crash).
- Bench note: parallel emulator lanes need their own AVD and console port (`TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584`;
  `app/tools/testbed/README.md`).

## Work (left)
1. Independent re-review + merge of PR #44.
2. After the 0.9.0 Play internal build: record Play's three percentages and the card's word (Low / Medium / High) here,
   before and after.
3. The owed R8 device checks (T1003).

## Acceptance
- The build prints the three percentages; a check fails on `-dontoptimize`/`-dontshrink`/`-dontobfuscate` and under
  the floors.
- Play's card no longer says Low; its three figures are in this ticket.
- Every bench passes on the build with narrowed rules.

Out of scope: resource shrinking (stays off, `r8-keep-rules.pro` says why), Hermes JS bytecode (Play scores DEX only).

Risk: medium (narrowed keep rules; each one bench-proved). Size: M. Depends on: T1003. Owner: none until Play's figures.

State 2026-11-22 (stopped for credits): done: R8 on for every release build, mapping to Play, r8-report scores + floors, benches, docs (step 6), review fixes; left: independent re-review + merge of PR #44, the 0.9.0 Play internal build and Play's DEX figures, the owed R8 device checks (T1003); branch perf/T1003-r8-release, head d64401b74 + this line (last fast-fail run whole on 6fd805936; the final one stopped for credits).

## Merged in 2026-12-04 (T1409)

### T1003 — Android: R8 on for every release build, production included (Play: "Obfuscation 1%") (from T1003-r8-on-for-production-play-obfuscation.md)
Source (owner 2026-11-22, pasting the Play Console notice verbatim): "DEX code optimization is below our threshold.
Improve your percentages in the following categories: Obfuscation (1%). Percentages under 25% in any category of your
app may impact your visibility and publishing capabilities on Google Play. To prevent this, optimize your app by the
deadline." The deadline date is not needed (owner 2026-11-22: it goes in the next release regardless).
Built (lane L1, branch perf/T1003-r8-release, c34b990ba + 6f0be8f4d): R8 the default (`plugins/with-r8.js`,
`CANIFISHTHIS_R8` refused, escape `CANIFISHTHIS_NO_R8="<reason>"` refused in production), no `-dont*` in the merged
config (checked by `r8-report.mjs check`), `play-upload.py --mapping` uploads the mapping with the AAB, benches green on
that head (`bg-install` 8/9, the FAIL is T738's), docs AGENTS.md rule 34b, `runbooks/release-by-hand.md` step 6,
`app/tools/testbed/README.md`. R8's own figures then: obfuscation 72.5%, optimization 72.0%, shrinking 72.3% (was 1%).
Left:
1. Independent re-review + merge of PR #44.
2. The 0.9.0 Play internal build; record Play's "DEX code optimization" figures (target: every category >= 25%, notice
   gone) here and in T1009.
3. Device checks owed with R8 on (go into the 0.9.0 test pass): expo-location's locate (`locate` bench / "At my
   location" with a real fix); the expo-background-task / expo-task-manager task running in the background
   (`bg-update`); an expo-notifications local alert firing; the in-app update prompt and Play Core on the Play Internal
   build (only a Play-installed build can show it).
Acceptance: production prebuild has `android.enableMinifyInReleaseBuilds=true` + keep rules; merged config has no
`-dontobfuscate`; the Play upload sends the mapping (a missing mapping stops it); six benches pass with R8 on; Play's
obfuscation figure for the build >= 25% and recorded. Risk: medium. Owner: no decision needed; the usual phone check on
the release build. Owner lines: none open.

### T1027 — Android R8: push the optimization / shrinking / obfuscation scores past ~72% (from T1027-r8-push-past-72.md)
Source: owner 2026-11-22 23:45 (dialog on T1009): "Do 1 but make a ticket to push higher in future" — 72% accepted for
0.9.0 (T1003/T1009), this ticket to go higher later.
Built (lane L2, branch perf/T1027-r8-scores): c933e56a1 (skips + restated rules: `plugins/with-r8.js` `IGNORED_RULES`,
`r8-keep-rules.pro` rules 8-10), 9540bd6db + 4d4f9aa87 (`notify-fire` bench), 3f8764802 (rule 1b), fbe207d98 (floors
70 -> 75/75/75, pinned by a test), review fixes 7e5366c04, 19bfd447d. Scores 72.03 / 72.32 / 72.46 -> 76.04 / 76.35 /
76.51 with expo-notifications, pdfiumandroid, expo-task-manager + expo-background-task skipped. Walks (R8 on, AVD
`n1_pixel_b`, reports `app/tools/testbed/out/runs/t1027*`): install, saved-spots, regs-open, memory, mode-switch, spots
green; notify-fire 5/5 on fbe207d98's APK.
Left:
- The independent review and merge; Play's figures after the next Play internal build.
- Rule 1b, a defect of every R8 build since T1003, 0.9.0 included: WorkManager's own rule keeps
  `androidx.work.OverwritingInputMerger`'s name but not its constructor, so every WorkManager run failed ("Could not
  create Input Merger"); the background check (gauge alerts, update and new-version notices) never ran with R8 on.
  Cherry-pick onto release/0.9.0: 448b31d3d (`-keep class * extends androidx.work.InputMerger { <init>(); }`, branch
  fix/T1027-workmanager-input-merger). Logcat without it: "WM-InputMerger: java.lang.NoSuchMethodException:
  androidx.work.OverwritingInputMerger.<init> []"; with it "BackgroundTaskWork: doWork: Running worker" and "Worker
  result SUCCESS".
- Left as they are: expo-modules-core `io.github.expo.modules.v2.** { *; }` / `kolibri.**` (199 + 29 classes) and
  react-native-svg (54) are project dependencies (AGP `ignoreFrom` filters only external AARs; a pnpm patch of their
  rule files would be the way, not done); react-android `com.facebook.react.bridge.** { *; }` (157) is reached by name
  from C++ through fbjni, so no walk can prove a narrowing; MapLibre `org.maplibre.geojson.**` (43) is small.
- Latent gap (rule 8b + AGENTS 34b): ChannelAwareTrigger and TimeIntervalTrigger have no serialVersionUID, so a
  notification SCHEDULED before an update would not load after it; the app schedules none.
- Not green, not from these rules: `offline`'s "rule book opens offline" step; `tap-stalls`' cold start (one JS stall
  of 315 / 544 ms in "decode paint", under load). Not walked: `bg-install`, `crash-bed`, `report`, the cross-update
  cases, a Play-installed build.
Depends: T1003, T1009. Size: M-L. Owner lines: none open.
