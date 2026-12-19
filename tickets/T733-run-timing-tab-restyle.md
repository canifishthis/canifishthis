# T733 — Switching to the Run timing tab holds the screen for about a quarter second

Status: OPEN — 1.0.1: first open no longer waits on the network (169-347 ms held before -> none, de7389481); the final code (7a1f6a417) is not yet confirmed under 100 ms in quiet runs; left (Claude): on the Mac, 3 quiet first-open runs of the final code (load < 8), steps in "Device steps"

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T733 | Switching to the Run timing tab holds the screen for about a quarter second (the tab's own restyle; every other switch is 0 ms after T716) | OPEN — 1.0.1; final code d1 89 ms, d2 406 ms (load ~22) | 85f6c8d62, d8756f499, 1735b7138, de7389481, f8a959309, 7a1f6a417 | left: 3 quiet first-open runs of the final code (load < 8), Claude |

Release: this release
Affects: mobile app

Source: T716's measurements, 2026-11-14 (`T716-stream-tap-slow-no-feedback.md`, "Run timing 262 ms: the tab's own
restyle, no salmon work in it"). Carried as a loose note until the 2026-11-14 tidy-up; tickets are the sole source.

## Problem
After T716 every other map-mode switch measures 0 ms of blocked screen on the test-bed phone. Run timing still blocks
for about 262 ms: the map restyles all of its run-timing layers in one go when the tab is picked. Build 31's
`tap-stalls` run passed (worst 133 ms, on Run timing), so this is not a failure today, only the slowest switch left.

## Work
1. Measure first on the newest build (`node app/tools/testbed/run.mjs tap-stalls`), cold and warm, so the number is
   current.
2. If it is still the worst: prepare the run-timing style before the tab is shown (as T716 did for the lift), or apply
   it in steps so no single frame holds the screen.
3. No change to what the tab shows.

## Acceptance
- `tap-stalls` shows the Run timing switch under 100 ms blocked, others unchanged.
- The tab's colours and key match before and after (one picture pair).

## Measured 2026-12-07 (step 1)
`tap-stalls` on `n1_pixel_b` (APK df75ba9e3, Mapbox; the bench now watches three warm switches too and opens Run timing
through the Facts tab, 3b34676df: the "Info" tab was renamed, so the old bench never reached it). JS stalls over 50 ms:

| run | Salmon | Run timing, first open | Run timing, warm x3 | note |
|---|---|---|---|---|
| 1 (fresh install) | 74 | not reached (old bench) | not reached | cold start 412 |
| 2 | 122 | 83, 120, **135** | 0 / 61 / 0 | cold start 858 |
| 3 | 92 | 64, **224**, 72 | 180 / 201 / 70 | busy machine: the switch back to Standard stalled 834 |

Reading: the restyle itself (a warm switch) no longer holds the screen in a quiet run; what is left is the FIRST open
(no `[work]` line, so not the salmon). It is still the worst switch, over the 100 ms goal. The noise between runs (run
3) is larger than any fix could show, so no change was made without a probe naming the cost. Pictures of the tab as it
is today (for the after pair): `app/tools/testbed/out/runs/t733-before2/003-tap-stalls-the-run-timing-tab.png` (local,
git-ignored). Other benches still tap "Info" (`mode-switch`, `regs-switch`, `release-follow`): not changed here.

## Lane b012/3, 2026-12-07 (probe + one fix; NOT done)
Probe built (`app/packages/map/src/native/tabProbe.ts`: `[work]` from 5 ms on the phone style compose, the paint-default pass,
the colour channels, the swap relabel, the feature-state call; `[tab]` lines per step) and a bench, `tab-times`
(`node app/tools/testbed/run.mjs tab-times`, n1_pixel_b, fresh install, 1 first-open lap + 3 warm laps). The Facts tab's own
mount is not probed (ui-native, not this lane's files); what it adds is whatever the named work leaves over.
- NAMED, first open of Run timing: the phone style is composed THREE times in the one switch (56 + 34 + 12.5 ms), then the
  paint-default pass (26 ms), the runs input and channel (7 ms), the swap relabel (22 ms) and `setFeatureStates` (15-23 ms
  per call), plus first-time flow-area / flow-small decodes (46 + 34 ms): about 130 ms of JS work in 276 ms of stall. Two runs:
  276 ms and 219 ms worst stall on the first open (goal 100): NOT met, not fixed.
- Warm switches (3 laps): composing the style and its paint-default pass (25-77 ms on Rules / Salmon / Standard, 8-15 ms on
  Run timing) was a stall at the switch; after the kept-look cache it is 0 ms (below). The stall left on Run timing warm is
  the swap relabel (10-70 ms) and the one `setFeatureStates` call (6-120 ms): next lead = the relabel after a style swap.
- Fix shipped: kept looks (`lookCache.ts`, see T1303). Warm Run timing worst stall: before 0 / 0 / 542 (noise), after 72 / 99 /
  192: no better, not told from noise; the first-open stall is what the ticket's goal is about and it is untouched.
Commits: see T1303 (same change). Reports: `/private/tmp/claude-502/s/742984418384/scratchpad/T1303/before-tab-times-report.md`, `after-tab-times-report.md`.

## Lane b012/3, 2026-12-08 (one compose fewer; the stall NOT fixed)
Cause of the three composes (probe `tabProbe.why` in `tab-times`, n1_pixel_b): a Run timing first open composes the style in
stages as its inputs arrive: (1) the tab's modes, with the status / salmon / method values cleared; (2) the lake facts
arrive and change `valuesKey` through `stocked` and `survey`; (3) the runs feed arrives (the `basin` mode and `runs.key`).
Stage 2 was needless: the lake channels are feature-state labels and the style reads nothing from them (`ChannelValues`;
a test composes the same style with and without them in the lake modes).
Change: `valuesKeyOf` (`usePhoneStyle.ts`) leaves `stocked` / `survey` out of the style's values key (`PhoneMap.tsx`). Run
timing first open now composes 2 times, not 3 (3 of 3 runs after, 4 of 4 before). Stage 3 stays: it is the runs feed
arriving after the switch (the decode of flow-area / flow-small in the data package is not read ahead; not changed).
Numbers (first-open worst stall, ms): before 0, 130, 141, 437 (loaded machine); after 172, 213, 217. Compose itself is
5-12 ms in these runs. The stall did not drop and cannot be told from noise: the remaining cost is not the compose.
Next: the Facts tab's mount and the decodes (flow-area, flow-small) in the first open.
Tests: `valuesKey.test.ts`; `vitest packages/map tools/testbed tools/clock.test.ts` green; tsc map clean.

## Lane b012/3b, 2026-12-08 round 2 (read-ahead not happening; attempt not shipped)
Probe runs p1, p2 (n1_pixel_b, `tab-times`, probe build): the runs feed is NOT read ahead. No `[tab] runs latest` line
comes before the first tap; the first `latest()` call is the tab's own (53 ms after the style is asked). Feed and facts
arrive 459-729 ms after the ask, which brings the second compose (`basin` mode, `values[4]`) and the late stalls. Colours
drawn at 1042 ms on the first open; warm laps have the feed at about 35 ms and no stall.
Attempt (not shipped): `usePrewarmRuns` (`prewarm.native.ts`) waited 1500 ms not 4000, bounded the idle wait
(`requestIdleCallback` timeout 2000 ms), and asked `latest({ handles, epoch })` with the tab's own handles
(`vintage.tiles`). In 8 runs with it (f1-f3, g1-g3, d1-d2) there was still no read-ahead line, and not even the
hook's own first probe line (`prewarm runs effect`). First-open colours were 534-964 ms, the same noisy range as before. No gain, so
it was reverted.
Open question for the next round: does `usePrewarmRuns` (mounted in `useMapColouring.ts`) run before the first tap at
all, or does the test bed's app log only keep lines from the tap on? Settle that first (a log line at app start that
the report must show), then retry the read-ahead.


## Lane A 0.12.1, 2026-12-11: the read-ahead was thrown away (fixed)
Settled the round-2 question: `usePrewarmRuns` does run; the bench could not see it because `tab-times` clears logcat before
each tap (`d.logcatClear()` in `sw()`), so any line logged before the first tap is gone. The read-ahead was wasted another way:
`useRunTiming` (`packages/ui/src/runTiming.ts`) asked `fresh: epoch > 0`, and the sync epoch counts every feed found moved since
launch (gauges, DFO; `ui/src/sync.ts`), so on a fresh start it is past 0 before the tab is opened: the first ask skipped the
source's hold (`data/src/feed/runtiming.ts`) and read the network again. Fix (de7389481): fresh only when the epoch moved since
the hook's first ask (a sync while the tab is in use still re-reads, T552 item 5). Test: `runTiming.render.test.tsx` (fails with
the old line: mutation run). No change to what the tab shows (same feed, same data; no picture pair taken).

A/B, `tab-times` with `TABTIME_LAPS=1`, n1_pixel_b, a fresh install per session, alternating builds (a = 6fb090a86 before,
b = de7389481 after; command: `HEAVY_LOCK=~/.claude/heavy-job-4.lock TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 TESTBED_APK_TAG=<a|b>
TABTIME_LAPS=1 scripts/heavy.sh t733 30 -- bash app/tools/testbed/session.sh [--build] -- node app/tools/testbed/run.mjs
tab-times --no-r2 --out <dir>`):

| run | first open: longest hold (ms) | first open: tap to colours (ms) |
|---|---|---|
| before a1 / a2 / a3 | 169 / 210 / 347 | 797 / 832 / 1230 |
| after b1 / b2 / b3 | none of 50+ / none / none | 499 / 516 / 565 |

Goal (under 100 ms, 10 % margin) met in every run. The other switches' first-open holds stay in their noisy range (Conditions
before 79 / 106 / 377, after 69 / 146 / 95; Salmon 98 / 91 / 127 against 86 / 90 / 168).

Review (2026-12-11): the read-ahead could be up to an hour old when the run-timing feed had moved. Now the first open draws it,
then asks fresh ONCE behind it (f8a959309); an unchanged feed answers the same object, so nothing moves on the map; a moved one
replaces it. The first such build held ~300 ms about 500 ms after the ask (c1 354, c2 302 ms): the re-read parsed the few-MB
capture back on the JS thread. Fix 7a1f6a417: with an answer in memory the capture is never read back (tests in
`runtiming.test.ts`, each mutation-checked). After (7a1f6a417): d1 first open 89 ms (held at 92 ms, the compose stage), d2 406 ms
under load average 22 (its "colour channel salmon off" took 256 ms against 7 ms in quiet runs; its warm lap held too). Same
event chain as b1-b3, no extra compose. The c/d runs: `app/tools/testbed/out/runs/t733-{c1,c2,d1,d2}` (local).

Numbers for the final code so far (first open, longest hold): before 7a1f6a417 (recheck parsing the capture back) c1 354 ms,
c2 302 ms; at 7a1f6a417 d1 89 ms (load ~7.5 at its end), d2 406 ms (load ~22; one work item 256 ms against 7). Three quiet
re-runs (load < 8) were queued 2026-12-11 and stopped before any ran (machine load ~27-30, three chats): still owed.

## Device steps for the Mac (written 2026-12-18 from a cloud thread; nothing here needs thinking)
No code is owed: 7a1f6a417 is on main. Only the three quiet runs. Scenario `tab-times`, emulator `n1_pixel_b` on port 5584, lane 4.
`tab-times` times a FIRST open after a fresh install, so `TESTBED_MAPBOX_AVD` is NOT set: n1_pixel_b then gets the uninstall the
2026-12-11 A/B runs had (one Mapbox monthly user per run, logged). Start each run only at load average under 8 (`uptime`).
1. Build once from main (any commit at or after 7a1f6a417), run 1:
   `HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job-4.lock TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 TESTBED_APK_TAG=t733e
   TABTIME_LAPS=1 scripts/heavy.sh t733 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs
   tab-times --no-r2 --out app/tools/testbed/out/runs/t733-e1`
2. Runs 2 and 3: the same line without `--build`, `--out …/t733-e2` and `…/t733-e3`.
3. Read each report's Run timing row: "first open: longest hold" and "tap to colours". Pass: all three holds under 100 ms (no hold
   of 50+ counts as 0), as b1-b3. Write the three numbers and each run's load average into the table above, then close T733
   (one PR, docs(T733)). A run over 100 ms at load under 8: keep T733 open and write the run's `[work]` lines here.

