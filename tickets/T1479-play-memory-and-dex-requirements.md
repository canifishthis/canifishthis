# T1479 — Google Play memory and DEX requirements (enforced 2027-02-15): check we pass

Status: OPEN — before 2027-02-15 (owner 2026-12-09 asked to look at the Play developer update)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1479 | Play memory + DEX requirements (2027-02-15): check we pass | OPEN | — | measured 12-09: peak 426 MB fg, 330 MB bg (limits 2048 / 1024); left: bitmaps on a phone (Claude); owner: Android vitals Memory + bundle explorer DEX; items 3-4 (T360, T740) |

Release: next release
Affects: mobile app

Source: Play developer update email (2026-12-09) and its pages: blog "app-broader-memory-limits" (2026-08-19) and Play
help answer 18852573 ("Preview: Memory Usage Optimization"). From 2027-02-15 an app over the limits may lose
visibility, get update limits or paused installs.

## The rules (apps, mobile + tablet, daily P90 over a rolling 7 days, Android 16+ data)
- Anonymous RSS + swap, by RAM tier: 4 GB phone: foreground 2 GB, background / foreground service 1 GB; 6 GB: 2.25 / 1.25;
  8 GB: 2.25 / 1.5; 12 GB: 3.25 / 1.75; 16 GB: 4.25 / 2 GB. Under 4 GB and over 16 GB: no limit. Cached: no limit.
- Bitmap memory: foreground none; background and foreground service 200 MB; cached 400 MB.
- Android 17 enforces its own per-app limit at run time: first forced swap (jank), then a kill
  (`ApplicationExitInfo` REASON_OTHER, description has "MemoryLimiter:AnonSwap").
- DEX: only apps with more than 10 MB of DEX must reach 25% optimization, shrinking and obfuscation (App bundle explorer).

## Where we stand (2026-12-09, Claude)
- DEX: release APK of 0.12.0 batch 4 (`wt-b012-4-phone`, 2026-12-08) has one classes.dex of 9.2 MB, after R8
  (`plugins/with-r8.js`, minify on). Under the 10 MB line, and R8 already shrinks / optimizes / obfuscates. Watch it:
  0.8 MB of headroom; native libs (50.9 MB) do not count.
- Memory: last measures (T360, MapLibre builds, emulator) peak 314-396 MB PSS at Conditions / Salmon, about a fifth of
  the 2 GB foreground limit. Not measured since the phone moved to Mapbox (T1433), and never as anon RSS + swap, nor in
  the background (the 1 GB / 200 MB bitmap limits). `modules/memory-trim` answers onTrimMemory (allocator purge +
  SQLite shrink); whether Mapbox frees its caches on that signal is not verified.

## Measured 2026-12-09 (Claude, step 1)
0.12.0 batch 4 test-bed APK (6decf7a74, Mapbox 11.33.0), emulator n1_pixel (Android 15), clean install, run
`out/runs/2026-12-09T20-47-06` (branch t1479-memory-measure). Anon RSS + swap (RssAnon + VmSwap), MB:
boot 285 · 10 pans 300 · zoom +4 328 · satellite 334 · water page **426 (peak)** · Conditions 359-381 · Salmon 364 ·
after critical trim 331 · **home, 60 s in the background 330**. PSS peak 441 (water page).
Against the smallest limits (4 GB phone): foreground 426 of 2048 MB (21%), background 330 of 1024 MB (32%).
Not measured: bitmaps (this emulator's meminfo lists no Bitmap rows: read on a real phone or Android 16+), GPU memory
(the emulator reads Graphics 0). The rule-book steps failed (a search result opens the water on its Map view: T360
work item 3), so the rule-book viewer's memory is not in this run.

## Work
1. Claude: on `n1_pixel_mapbox` (via `scripts/heavy.sh`), `dumpsys meminfo` (anon RSS + swap, Graphics) at map, water
   page, Conditions, Salmon, satellite corridor, then home-button to background for 60 s and read again; record here.
2. Owner: Play Console > Android vitals > overview, "Memory" heading (P90 by state; it may say not enough data) and
   App bundle explorer for the 0.12.0 bundle (DEX size + the three %); send a screenshot.
Acceptance: each limit has a number beside it here, all under. Size: S.

## Merged in 2026-12-15 (T1599): T360 and T740 — memory leftovers (full text in tickets/archive/closed-2026.tar.gz: T360-app-memory-footprint.md)
3. From T360 item 3: the test-bed memory scenario's rule-book step needs a tap on Regulations first (a search result opens the water on its Map view); the Salmon step taps `regs-paint-salmon`; check "one viewer per trace" (the second PDF open's shot and its `drawPdf` lines). Then the rule-book viewer's memory is in the run.
4. From T740 (kept-map memory, in T360's text): the map kept under a water's page cost iPhone +49 to +66 MB (peak 389 MB with the rule book opened twice over a page; about 180 MB held while a page is up). Android never had a like-for-like pair. Do one pair on each platform (kept map off by a test-bed flag against on: page up, rule book open, rule book closed, page left); if the kept map is the cost, drop what is cheap to get back while hidden and re-run `back-flash` (0 flash frames must hold). Aim: a page up costs no more than about 25 MB over the map alone.

## Owner
- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
