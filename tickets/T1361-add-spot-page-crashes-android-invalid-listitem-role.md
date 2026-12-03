# T1361 — Opening the Add spot page crashes the Android app: `accessibilityRole="listitem"` is not a role Android accepts

Status: IN PROGRESS — fixed on main by #534 (d0b854c3e; on release/0.11.0 as ac60b6767); the release gate (T1367) passed on it 2026-12-02; build 49 is on Play Internal and Closed (replaced 48); left: the production AAB and track are the owner's (## Owner)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1361 | Opening the Add spot page crashes the Android app (invalid `listitem` accessibility role) | IN PROGRESS — fixed, in build 49 | d0b854c3e ac60b6767 | patch in production (owner 2026-12-03); next: close at the next close-out |

Source: owner 2026-12-02, Play Internal build 48, Android 37: "Add a spot crashes the app right now". Worker (production): report
609d5cd0f1f6e3a7 (2026-12-02 16:24 UTC, from More, 0.11.0 build 48); crash kinds c3cf380cb6d8f229 (3 on 0.11.0, two installs, Android 36 and 37) and
1513f73e57314074 (1, 0.11.0): `NativeExit CRASH while foreground / background`, empty stack (the process died before it could report).

## Cause (read from the test bed's logcat, 2026-12-02)
`app/tools/testbed` `saved-spots` on a release build of `release/0.11.0` (R8 on): Spots → Add, then
`FATAL EXCEPTION: main … JSApplicationIllegalArgumentException: Error while updating property 'accessibilityRole' of a view managed by: RCTView`,
`Caused by: java.lang.IllegalArgumentException: Invalid accessibility role value: listitem`. It is thrown while the native view is created, on the
UI thread, so no JS handler can catch it: the whole app ends. The one use in the app is `app/packages/ui-native/src/add/StepBar.tsx:16` (each step
of "1 Where · 2 The spot · 3 This visit"), added by T1315 (`e620ee608`, 2026-11-30). Every way into the add page mounts the step bar, so every way
crashes: the Spots tab's Add, a long press on the map, a spot's "+ Add a visit". Not verified: opening an existing saved spot (the run died at Add
first).

## Why nothing caught it
Jest and the web build accept any role string; the 93 render tests for the Spots tab, folders and the add flow pass. The rewritten test bed scenarios
had never run (restart page `saved-spots.md`), and the phone checks on build 47 did not open the add page. See T1367.

## Work
1. Give the step bar a role Android accepts (the parent `list`/`tablist` and its children, or none: decide with the a11y words; the screen reader
   still reads each step's label). Change only what the crash needs.
2. Search the app for every other `accessibilityRole` / `role` value and confirm each is one React Native's Android accepts (T1367 makes this a test).
3. Prove it: the test bed's `saved-spots` and `spots` scenarios on a release build pass the Add step; read the logcat for any `FATAL EXCEPTION`.
## Proof (2026-12-02, release build of 58ead965d, R8 on, `--no-r2`)
`scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh --build --max-min 60 -- node app/tools/testbed/run.mjs install saved-spots spots --no-r2 --keep-going`:
`install` and `spots` PASS (Add -> At my location -> name -> step 3 -> Save, offline, all steps); `saved-spots` passes the add page's three steps, Save, the spot page,
the visit card and the visit page, and its alert steps; one step, "the Spots list", fails (no `spots-screen` in 10 s), filed as T1370, not a crash. No
`FATAL EXCEPTION` and no `APP CRASHED` in the run. Not verified: a long press on the map, "+ Add a visit", opening an existing spot; an iPhone; a physical device.
## Acceptance
Spots → Add, a long press on the map and "+ Add a visit" all open the add page on an Android release build; no `FATAL EXCEPTION` in the run's logcat.

## Owner
- [x] 2026-12-02 — The production AAB (build 50) for the 0.11.0 patch: run `CONFIRM_PROD=canifishthis.ca deploy/prod/build-apk.sh "--same-version=0.11.0 patch: T1361 add-page crash fix"` from release/0.11.0 once its CI is green (it refuses a run that is not finished and green); then the production track is yours. → "It is in production" (2026-12-03)
