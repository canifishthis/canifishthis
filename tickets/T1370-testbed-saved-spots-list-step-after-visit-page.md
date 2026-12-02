# T1370 — Test bed `saved-spots`: the "Spots list" step finds no `spots-screen` after the visit page

Status: IN PROGRESS — the step was wrong, not the app (cause below); fixed in PR fix/T1370-testbed-spots-list-back; left (Claude): the release gate's device run proves it

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1370 | saved-spots step "the Spots list: the row, its lines and Show" fails: no `spots-screen` in 10 s | IN PROGRESS | pending | the gate's device run (`scripts/release-gate.sh`, T1367) proves `saved-spots` passes; then DONE with hashes |

Source: the proof run of T1361 (build of 58ead965d, run 2026-12-02T17-18-05): every add / spot / visit step passed and no `FATAL EXCEPTION` was logged; only this step
failed (the step before it left the visit's page; the step waits for `spots-screen`). Not a crash. The release gate (T1367) needs `saved-spots` green.

## Work
1. Read the step's screenshot and the scenario (how it leaves the visit page: `input keyevent 4` count, T1317 back behaviour: visit -> spot -> list).
2. Fix the step if the app's back path changed on purpose (T1315/T1317), or the app if a back lands somewhere wrong.
## Acceptance
`node app/tools/testbed/run.mjs saved-spots` passes on a release build.

## Cause (2026-12-02)
The failing shot is the SPOT's page (one back too few), not a wrong app path: the steps before it scroll the visit's page, so `visit-title` is off screen and
not in the uiautomator dump; the step then took the visit page for the spot page, pressed back once (visit -> spot) and waited for `spots-screen`. `route.ts`
`back` from a spot goes to the Spots list, as T1317 intends. The step now presses back per page until `spots-screen` shows (at most two).
