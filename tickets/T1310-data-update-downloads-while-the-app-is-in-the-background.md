# T1310 — The data update keeps downloading while the app is in the background
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1310 | The data update keeps downloading while the app is in the background | OPEN | — | next release: reproduce on the emulator, then move the download to the system's downloader |

Owner 2026-11-29, Play Internal build 45 (0.10.0, staging data): "the refresh data for 0.10 is not being downloaded in background when app is minimized. It should still download with system download."
Not yet reproduced by an agent. Work: 1. find how the update's files are fetched today and why they stop when the app is minimized (JS fetch paused with the app, or a system download that is cancelled). 2. the update's files go through the system's background downloader (Android DownloadManager or WorkManager; iOS background URLSession), resume after a kill, and are verified (size, sha256) before the swap as today. 3. the progress shown on return is the real one; a failed download is said, never silent (W46).
Acceptance: start the update, minimize the app for the whole download, return: the update is complete or still progressing, never restarted from zero; pinned by a device-driver flow.
Depends: none. Size: M. Owner: no. Default: n/a.

## Plan
Planned 2026-11-29 (read-only pass; nothing run or reproduced). Owner answers: Q1 "it should update with the boot gif like when the data updates regs change that way; we just want everything to change then", Q2 A, Q3 A.

**What exists.** The system downloader is already built: T298/T912 queue every file of an update (data and big files) with Android's DownloadManager / the iOS background URLSession before the install starts (`boot.ts` `stage` → `handOver`, `bgDownload.ts`). `bg-update` proves a KILLED app keeps downloading. It does not test a MINIMIZED app whose process stays alive with JS frozen.

**Suspects (none confirmed).** S1: `fill`/`fetch` judge "stuck" by wall-clock (`clockNow() - movedAt` vs `stuckMs`/`cutWaitMs`, `bgDownload.ts:262-271, 326-328`); a frozen JS clock reads as minutes of stall, so on return the job is removed and queued again from zero. S2: a big update on a metered line waits for Wi-Fi (`service.ts:525`) with no reason on screen. S3: the job finished while JS slept and nothing claims it or moves the bar until JS runs.

**1. Angler, before and after.** Before: minimize mid-update, return, and the download restarted, stalled or showed 0 with no reason. After: the bar starts from the bytes the system already holds, the update completes or keeps going, bytes already down are never thrown away, and a wait or failure says why (W46). Q1: when the update is complete it applies through the same boot screen (the boot gif) as T1316's apply, so everything changes at once; no separate "checking" or "Updated" step.

**2. Files.** Step 0: reproduce on the emulator with the new scenario before any fix.
1. `app/tools/testbed/scenarios/bg-update-minimized.mjs` (new): Home with the process alive, minimized for the whole download, return; asserts no job removed or requeued, no byte count down, update complete or progressing.
2. `app/tools/testbed/scenarios/index.mjs`: register it.
3. `app/packages/data/src/release/bgDownload.ts`: "stuck" counts polls that ran and saw no new byte, not wall-clock across frozen JS; one fresh look at the job after a resume before any remove/requeue (S1).
4. `app/packages/data/src/release/bgDownload.test.ts`: the new unit tests.
5. `app/packages/data/src/update/service.ts`: on foreground return re-look at the running stage and refresh the bar; a reason for every wait (S2/S3); a finished stage applies through the T1316 boot path (Q1).
6. `app/packages/data/src/update/service.test.ts`: pin the return refresh, the reason and the apply hand-off.
7. `app/packages/core` `UPDATE_WORDS`: one waiting-reason line, composed in core (rule 33).
8. `app/MAP.md`: one line on the minimize rule.
9. This ticket: Plan, status row.
10-11. Q3 A: `app/apps/mobile/modules/bg-download` (Kotlin and/or Swift) and its test, only if step 0 shows the fault is native. Size then ~11.

**3. Tests.** Unit (fake clock, fake downloader): a job that moved while JS was frozen is not removed on resume; a real stall (polls ran, no byte) is still requeued; a job done while minimized is claimed and verified on return with no second download. Service: return refreshes the bar from held bytes; a Wi-Fi wait says why. Device: `bg-update-minimized`.
```
cd app && rtk proxy pnpm --filter @app/data exec vitest run src/release/bgDownload.test.ts src/update/service.test.ts
scripts/fast-fail.sh
scripts/heavy.sh t1310-minimized 25 -- node app/tools/testbed/run.mjs bg-update-minimized --no-r2
```
The vitest filter form is read from the repo layout; the builder confirms it. `bg-update` runs once at the end (shared code).

**4. Risks.** Guessed cause: step 0 reproduces first, plan edited if S2/S3. Loosening the stall guard: the rule stays, counts polls, a unit test pins a true stall still requeued (W46). Silent fallback to the in-app download: any switch is logged and reported. T1316 overlap: touch only the stall, return and apply hand-off paths. iOS is benched (owner 11-06): iOS covered by the shared unit tests only, said here. Emulator job is heavy: `scripts/heavy.sh`, once, `--no-r2`.

**5. Owner answers.** Q1 apply through the boot gif, everything changes then. Q2 A: keep the Wait-for-Wi-Fi setting, add a line saying so, no change in data use. Q3 A: a native fault is fixed in the same PR.

**6. Size and builder.** M, 9 files (about 11 with the native module). Sonnet builds it (app and tests; no regulation data, pipeline or release gate). Depends: none; T1316 follows it.
