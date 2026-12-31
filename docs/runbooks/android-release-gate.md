# Runbook: the Android release gate (T1367, from T1361)

**Before ANY upload to Play (Internal included) run `scripts/release-gate.sh` on the release branch's HEAD.** The crash of T1361
(`accessibilityRole="listitem"`, builds 47 and 48) passed Jest, the web build and the phone checks; the test bed found it in five
minutes once it ran. The gate is that run, every time:

```bash
scripts/release-gate.sh               # builds the release APK (R8 on) from this checkout, runs the gate, prints PASS or FAIL
scripts/release-gate.sh --reuse-apk   # the APK session.sh kept, when its stamp names this commit (a stale one is refused)
```

`make rc` runs it too, beside the Play and TestFlight builds, on the `n1_pixel` emulator: both builds wait before their upload
until it has passed on the rc's commit, and nothing goes up when it fails.

It goes through `scripts/heavy.sh` (one lane; the emulator and Gradle), with `--no-r2` (nothing is written to staging), and runs
`saved-spots`, `spots`, `new-screens` (a smoke over every screen a release adds), the `explore` tour, then `crash` last (it ends
the app on purpose, so the device log is kept before it). `app/tools/testbed/release-gate.mjs` reads the run folder
(`app/tools/testbed/out/gate/<stamp>/`, `index.html` inside) and **stops the upload on any of**: a scenario that failed or did not
run, `FATAL EXCEPTION` or `ANR in ca.canifishthis.app` in the device log, the app's own exit-record line naming a `CRASH` or `ANR` (the "NativeExit" the server files), an `APP CRASHED` step. A STOP
is read, fixed, and the gate run again; it is never skipped or loosened (W46).

- **A PR that adds a screen adds one `screen(...)` line to `scenarios/new-screens.mjs`** in the same PR (the ticket's rule).
- **The static half is in CI:** `app/tools/a11y-roles.test.ts` fails on any `accessibilityRole` / `role` outside React Native
  Android's own enum (read from the pinned `react-native`), so the same crash fails a pull request before a build.
- The phone checks of a release ticket open every new screen by hand too (the add page's three steps, a spot page, a visit page,
  folders); that is a person's look at the words, not the crash gate.
