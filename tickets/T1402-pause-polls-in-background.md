# T1402 — Android ended the app for CPU use in the background: the shared UI's polls never stop there

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1402 | Android ended the app for CPU use in the background (kind `2dc5e89461ea7cdd`): polls stop off screen | OPEN — next release | ba96d0f17, 9f6c2b395 | gate, PR, merge (Claude); then watch the kind two weeks after the release ships |

Source: production feeds worker, crash kind `2dc5e89461ea7cdd`, class defect, 1 report from 1 install
(`6350b678775de1ca`), app 0.11.0 (build 50, 39f47bc), android 37: "NativeExit EXCESSIVE_RESOURCE_USAGE while
background, 171 MB in use: [EXCESSIVE CPU USAGE] excessive cpu 7250 during # dur=# limit=2". The exit was at
2026-12-04T00:21:47Z (Dec 3, 4:21 p.m. PT); it was sent at the next start, 05:32Z. No stack (a system exit record).
Read with `GET /crashes?class=all` (read only), 2026-12-04. Owner 2026-12-04: "yes file the ticket and fix it".

## What it means

Android checks a background process's CPU time every 5 minutes; past the first checks the limit is 2% (`limit=2`).
7.25 s in a 5-minute window is about 2.4%: no runaway, a small steady load that never stopped after the app left the
screen. The shell already says when the app leaves and returns (`useResumed` → `appBecameInactive` /
`appBecameActive`, AppState on the phone, page visibility on the web), and the gauge judgement beat (`feedVersion.ts`,
T1205) and location (`locate.native.ts`) stop on it. The shared UI's other timers do not:

- `usePoll` (`async.ts`), and through it the sync check (`sync.ts`), the conditions colouring (`conditionsColour.ts`:
  fetches the feed and recomputes the whole map's standings), the gauge reading (`hooks/gauge.ts`), every 5 minutes;
  and the in-season notices, hourly.
- `useNetBps` and the download meter poll (`net.ts`), every 2 s; the satellite imagery probe (`imagery.ts`); the Runs
  play step (`runTiming.ts`), every 650 ms while playing.

Not confirmed on a device: one report, no stack. The polls are the cause the code points to.

## Work
1. One timer for the shared UI that runs only while the app is at the front: stopped by `appBecameInactive`, started
   again by `appBecameActive`, and a beat that fell due while away fires once on return (a poll catches up at once,
   as `feedVersion`'s beat does).
2. `usePoll`, `net.ts`, `imagery.ts` and `runTiming.ts` use it.
3. Tests: a poll makes no tick while the app is away, ticks once on return when due and not when not due; each
   converted timer stops off screen.

## Done so far
- `ba96d0f17`: `frontInterval` (`frontTimer.ts`); `usePoll`, `net.ts`, `imagery.ts`, `runTiming.ts` use it; a scan test
  fails on a bare `setInterval` in `packages/ui/src` (`feedVersion.ts` keeps its own gate).
- `9f6c2b395` (independent review, 2026-12-04): the in-front value began true and moved only on a change event, so a
  start straight into the background ran the polls there. `useResumed` now reports a background start at mount
  (`"background"` only; `"unknown"` counts as the front, as App.tsx's retry reads it); the gauge beat waits for the front.
- Not changed, from the review: `useBcToday`'s one-a-minute clock read (a state set that changes nothing until the day
  turns); every overdue poll fires together at the return (a stagger only if a device shows it); the map's native
  render loop in the background was not measured. If the kind comes back on the release carrying this, measure that.

## Acceptance
No shared-UI interval runs while the app is in the background (tests); the kind does not come back on the release
that carries this (watch `GET /crashes` two weeks after it ships).

Severity: medium (the OS kills the app; battery). Release: next app release. Model: Opus (main chat). Size: S.
Owner: no.
