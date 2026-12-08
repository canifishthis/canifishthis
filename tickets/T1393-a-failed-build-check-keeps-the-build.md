# T1393 — A failed build check keeps the build and asks to go on, instead of throwing the work away
Status: DONE — d45e2ec44 (b012/5a). r8-report exits 3 for a floor-only failure; build-apk keeps the AAB + kept.json and asks (tty) or prints `--continue-kept="<why>"` (no tty); tests pipeline/tests/test_soft_gate.py + r8-report.test.ts, mutation-proved

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1393 | A failed build check keeps the build and asks to go on, instead of throwing the work away | DONE (b012/5a) | d45e2ec44 | the phone build itself was not run (owner: no real build); the sort is proved by r8 exit codes + the continue path against stubs |

Source: owner, 2026-12-03 (T1155's Mapbox build 51 for Play internal, stopped after a whole build by R8's floor):
"maybe instead if the threshold fails it shoul dsend a prompt if the user wants to continue so it doesnt throw away
work?"

## Work
1. `deploy/staging/build-apk.sh` (and `deploy/prod/build-apk.sh`, which calls it): sort its after-build checks into
   two kinds. **Hard** (never continued): the upload signature, a secret token in the bundle, the release
   candidate. **Soft** (a threshold): R8's floors, and any other score or size limit.
2. A soft failure keeps the built AAB/APK and its mapping beside it, and prints one command that goes on from there
   (upload, version files, email) with a stated reason, e.g. `--continue-kept="<why>"`, like `--publish-only`.
3. In a terminal (stdin is a tty) it asks instead: "R8 shrinking 62.6% is under its floor 75%. Upload anyway?
   [y/N]", and asks for the reason on yes. Under heavy.sh in the background there is no tty: it never waits, it
   keeps the build and prints the command.
4. The reason goes where `--no-fast-fail`'s does (the run log and the email).

## Acceptance
A build stopped by a soft check is uploaded from the kept files without a rebuild; a hard check still stops; a
background run never hangs on a prompt. Tests for each. Depends: none. Size: S. Owner: no.
