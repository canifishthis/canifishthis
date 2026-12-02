# T1367 — Catch an Android-only crash on the new screens before a build reaches Play

Status: PARTIAL — parts 1-4 built in PR fix/T1361-android-add-crash-and-info-batch (commit 8db1f312b); part 5 (native crash-text handler) NOT built by decision; left (Claude): run the gate and the new-screens scenario green on the batch APK that ships T1361's fix

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1367 | A release gate that walks the new screens on a release build, plus a static check of accessibility roles | PARTIAL — parts 1-4 in review | 8db1f312b | run `scripts/release-gate.sh` on the batch APK that ships T1361's fix (the new-screens scenario is untested on a device); part 5 left |

Source: T1361. The crash sat in two Play Internal builds because (a) Jest and the web build accept any role string, (b) the test bed's rewritten spot
scenarios had never run, (c) the phone checks did not open the add page. The test bed found it in 5 minutes once it ran (`FATAL EXCEPTION` read from logcat).

## Work (the plan)
1. **Static check.** A vitest in `app/tools/` fails when any `accessibilityRole` or `role` literal in the app is outside the list React Native's Android
   accepts (read from the pinned React Native's own `AccessibilityRole` type or its Android `ReactAccessibilityDelegate` table, so it follows upgrades). Also
   a pinned list of the other props that Android validates at view creation.
2. **Release gate.** `docs/runbooks/release.md`: before any upload to Play (Internal included) run `saved-spots`, `spots`, `explore` (and `crash`) on the
   release APK with R8 on; any `FATAL EXCEPTION`, ANR or `NativeExit` in the logcat is a stop. One command in `scripts/` that builds, runs them with
   `--no-r2` and prints PASS/FAIL, through `scripts/heavy.sh`.
3. **A smoke flow over every new screen.** One Maestro flow that opens each screen a release adds (the add page's three steps, a spot page, a visit page, a
   folder, the Info tab, More) and asserts no crash; new screens add one line to it in the PR that adds them (a ticket rule).
4. **Phone-check list.** Add "open every new screen" to the phone checks of a release ticket (T1351's step 5 gets the add page, spot page, visit page, folders).
5. **Fail loud in the app.** Check whether a native view-creation error can be caught and reported before the process ends (an error boundary cannot; a
   native `UncaughtExceptionHandler` that writes the exception text for the next launch's crash report would give a real message instead of `NativeExit`).
## Left
- Part 5 (the native crash-text handler) is NOT built (owner brief 2026-12-02): left as the plan above. Until it exists a native view-creation
  error reaches the worker as `NativeExit` with an empty stack, as in T1361; the gate and the static check are what catch it first.
## Acceptance
Reverting T1361's fix makes the static check fail in CI and the release gate fail on the test bed; the gate ran green on the batch APK that ships the fix.
