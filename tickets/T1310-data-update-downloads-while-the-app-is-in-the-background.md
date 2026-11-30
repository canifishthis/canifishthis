# T1310 — The data update keeps downloading while the app is in the background
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1310 | The data update keeps downloading while the app is in the background | OPEN | — | next release: build the plan below (every update download through the system downloader) |

Owner 2026-11-29, Play Internal build 45 (0.10.0, staging data): "the refresh data for 0.10 is not being downloaded in background when app is minimized. It should still download with system download."
Not yet reproduced by an agent. Work: 1. find how the update's files are fetched today and why they stop when the app is minimized (JS fetch paused with the app, or a system download that is cancelled). 2. the update's files go through the system's background downloader (Android DownloadManager or WorkManager; iOS background URLSession), resume after a kill, and are verified (size, sha256) before the swap as today. 3. the progress shown on return is the real one; a failed download is said, never silent (W46).
Acceptance: start the update, minimize the app for the whole download, return: the update is complete or still progressing, never restarted from zero; pinned by a device-driver flow.
Depends: none. Size: M. Owner: no. Default: n/a.

## Plan
Planned 2026-11-29, revised 2026-11-30 after step 0. Owner answers: Q1 "it should update with the boot gif like when the data updates regs change that way; we just want everything to change then", Q2 A, Q3 A; 2026-11-30 "we want all downloading to follow the same path with the system download method … minimize testing needed to verify to limit heavy lane use, make tests very directed".

**Step 0 (done 2026-11-30, emulator, main 0e8e207).** New scenario `bg-update-minimized`: update `data-book` (13.8 MB) on a 120 kB/s Wi-Fi line, app minimized with its process alive for the whole download plus 120 s. PASSED: both system jobs finished while away, the app logged nothing while away (React Native's Android timers stop at `onHostPause`; the poll loop sleeps, native callbacks still run), on return both files were claimed, nothing queued again, staged, then applied. **S1 is not the fault; it is dropped.** What is left is that an update can still download OUTSIDE the system downloader, and one case downloads nothing until the app is open on Wi-Fi.

**The paths that do not go through the system downloader today (phone):**
- P1 (S2, most likely the owner's case): an update over `bigBytes` (20 MB) on mobile data with "Ask" (the default) or "Wi-Fi only" is HELD by the service (`service.ts` `maybeStage`, phase `waiting-wifi`): nothing is queued, so nothing downloads with the app minimized or closed; it starts only when the app sees Wi-Fi in the foreground. The first install already does it right (`boot.ts` queues Wi-Fi-only jobs, `queue(false)`).
- P2: `bgDownload.ts` `fetch` gives a data file up to an in-app download (`instead`) when its job is gone, failed, brought other bytes, was cut and did not resume in 90 s, or was parked `stuckMs`.
- P3: `fill`'s `fallback`: an older app's `.part` with no job resumes in the app (`nativeFill`).
- P4: `boot.ts` `handOver`: a queue that throws is logged and the install goes on in the app (every file then has no job).
- P5: the map assets file by file (`installAssets` over `rawFetch`, ~780 requests) when a manifest has no assets pack. Every manifest the pipeline writes has the pack (`pipeline/deliver/release/manifest.py:246`), so this path is dead on a phone.

**1. Angler, before and after.** (Opting in to mobile data stays: Download now, or Always.) Before: on mobile data a big update said "waiting for Wi-Fi" and did nothing until the app was open on Wi-Fi; a hiccup in the system's download quietly moved that file into the app, where minimizing stops it. After: every file of an update is a system download from the moment the update starts. On mobile data with Ask or Wi-Fi only the jobs are queued Wi-Fi-only at once and start by themselves on Wi-Fi, the app open, minimized or closed (Q2 A: no change in data use, one line says so). A system download that fails is queued again in the system a few times, then the update stops with words (W46), never a silent in-app download. When it is all down the update applies as today; the boot-gif apply (Q1) is T1316's, which depends on this ticket.

**2. Files.**
1. `app/packages/data/src/update/service.ts`: `maybeStage` no longer holds a big update on mobile data: it stages at once with `metered: false` (Wi-Fi-only jobs). The phase reads `waiting-wifi` while the network is metered and the setting is not Always, `downloading` otherwise (the network subscription moves it); `checkRelease` does not re-read under a stage in flight in either phase. OPTING IN STAYS (owner 2026-11-30: "user can opt into downloading on data tho"): the bell's Download now (asked first) and More → Data's Always call `setMobileData("always")`; with a stage in flight on Wi-Fi-only jobs the service asks the stage to hand its files to the system again with mobile data allowed (`ReleaseSpec.remeter`, boot's `handOver(next, now, true)`): a job with nothing down is queued again for mobile data, one with bytes is kept and switched by `fill`'s existing T756 rule; the phase moves to `downloading`.
2. `app/packages/data/src/release/bgDownload.ts`: `fetch` never calls `inApp` for a queued file: a gone, failed, other-bytes, cut-and-not-resumed or parked job is removed and queued again (the `fill` rule, `tries`), then throws the reader's words (`INSTALL_WORDS.stuck` or a failure). `fill` drops `fallback`: a `.part` with no job is queued from zero (said in the log). The header comment says the rule: one path.
3. `app/packages/data/src/release/drivers/install.native.ts`: `device()` passes no in-app download to `sys.fetch` / `fill` when the module is there; the no-module branch stays only for a build without the native module (none ships), said in its comment.
4. `app/packages/data/src/release/boot.ts`: `handOver` failing fails the install or update with words (reported), never goes on in the app (P4); the phone's `install` calls pass no `raw`, so a manifest without the assets pack fails with the existing "no way to fetch them" (P5).
5. `app/packages/core` `UPDATE_WORDS`: the waiting line: the update downloads by itself on Wi-Fi, app open or not (Q2 A), composed in core (rule 33).
6. Tests (below). 7. `app/tools/testbed/scenarios/bg-update-minimized.mjs` + `index.mjs` (step 0's scenario, retargeted to P1); `run.mjs` `updates` passes every argument (data-book's pad); `big-update.mjs` reads the new bell line. 8. `app/MAP.md`: one line: every update download is a system download. 9. This ticket.
Native modules: untouched (Q3 A only applied to a native fault; step 0 found none).

**3. Tests (directed; one heavy run).** Unit, light (vitest), each pinning one path closed:
- service: an update over `bigBytes` on mobile data with Ask stages AT ONCE with `metered: false` and reads `waiting-wifi` with the line; the network going unmetered moves it to `downloading` with no second stage; Always stages `metered: true` as today; Download now while waiting asks the stage to re-queue with mobile data (`remeter(true)`) and reads `downloading`.
- bgDownload `fetch`: each give-up case (gone, failed, other bytes, cut 90 s, parked) queues again in the system and never calls `inApp`; past `tries` it throws the reader's words.
- bgDownload `fill`: a `.part` with no job is queued, never the fallback.
- boot: a `queue` that throws fails the stage with words; a phone manifest without the assets pack fails, nothing fetched file by file.
```
cd app && rtk proxy pnpm exec vitest run packages/data/src/update/service.test.ts packages/data/src/release/bgDownload.test.ts tools/release-boot.test.ts packages/ui-native/src/InSeason.test.tsx
```
(The workspace runs vitest from `app/`; `--filter @app/data exec vitest` finds no test file.) Found while building: after `remeter` the old job ids are gone, so `follow` adopts the job `queue` made for the same url instead of counting a failure and queueing a duplicate (pinned in `release-boot.test.ts`).
Device, ONE batch (`session.sh` uninstalls the app every batch, so `install` runs first): `bg-update-minimized` retargeted to P1: the phone on mobile data (setting Ask), update `data-book` padded over 20 MB, Check now → `waiting-wifi` and the jobs queued Wi-Fi-only → minimize → Wi-Fi on (slow proxy) while away → the system downloads both files → return: claimed, nothing in the app, staged. The last step only resets the test channel (no apply: the next batch uninstalls anyway; step 0's apply step failed on bench navigation). Writes the staging test channel, so NOT `--no-r2` (the old plan's flag blocks `ctx.updates`).
```
scripts/heavy.sh t1310-p1 25 -- bash app/tools/testbed/session.sh --build --max-min 60 -- node app/tools/testbed/run.mjs install bg-update-minimized
```
Not rerun: `bg-update` (the killed-app path; its success path is unchanged, the changed failure branches are unit-pinned). `scripts/before_pr.sh` once at the end through `scripts/heavy.sh`.

**Second review (2026-11-30, a fresh agent) — fixed, each pinned:** (1) App.tsx never passed `remeter`, so Download now did nothing on a phone: wired, with `ReleaseSpec.system()` (true only for a boot with the system's downloader; without it the old hold stays, never an in-app download over mobile data); (2) a Wi-Fi-only stage older than the 3 h interval re-checked every second: a stage in flight schedules its next check an interval away; (3) a poll between `queue`'s remove and enqueue queued a duplicate: a gone job is looked for once more and the new one followed; an opt-in before the stage's own hand-over was undone by it: the hand-over takes it; (4) Wi-Fi → mobile data did not say "waiting" again: NetInfo's metered event is heard both ways; (5) an older app's `.part` with no job is queued at once in `queue`; (6) a `queue` that throws part way no longer moves `follow`'s rule.

**4. Risks.** Removing the in-app safety net: a system download that keeps failing now stops the update with words instead of finishing in the app. Accepted by the owner's one-path rule; the words and the report make it visible, and the next check tries again. T919 d's cut-and-resume depends on the data host's Range/length (live since 2026-11-22). iOS is benched (owner 11-06): the same shared code, unit tests only; its background session already honours Wi-Fi-only. T1316 overlap: this ticket touches only the download and the waiting phase, not the apply.

**5. Size and builder.** M, ~10 files, no native code. Opus or Sonnet (app and tests; no regulation data). One heavy batch, then before_pr. Depends: none; T1316 follows it.
