# T1479 — Google Play memory and DEX requirements (enforced 2027-02-15): check we pass

Status: OPEN — before 2027-02-15 (owner 2026-12-09 asked to look at the Play developer update)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1479 | Play memory + DEX requirements (2027-02-15): check we pass | OPEN | — | Claude: Mapbox-build memory measure; owner: read Android vitals Memory + bundle explorer DEX |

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

## Work
1. Claude: on `n1_pixel_mapbox` (via `scripts/heavy.sh`), `dumpsys meminfo` (anon RSS + swap, Graphics) at map, water
   page, Conditions, Salmon, satellite corridor, then home-button to background for 60 s and read again; record here.
2. Owner: Play Console > Android vitals > overview, "Memory" heading (P90 by state; it may say not enough data) and
   App bundle explorer for the 0.12.0 bundle (DEX size + the three %); send a screenshot.
Acceptance: each limit has a number beside it here, all under. Size: S.
