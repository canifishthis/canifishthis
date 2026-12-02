# T1370 — Test bed `saved-spots`: the "Spots list" step finds no `spots-screen` after the visit page

Status: OPEN — seen 2026-12-02 on the T1361 release-build proof; left (Claude): find out whether the app or the step is wrong

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1370 | saved-spots step "the Spots list: the row, its lines and Show" fails: no `spots-screen` in 10 s | OPEN | — | read the shot; fix the step or the app |

Source: the proof run of T1361 (build of 58ead965d, run 2026-12-02T17-18-05): every add / spot / visit step passed and no `FATAL EXCEPTION` was logged; only this step
failed (the step before it left the visit's page; the step waits for `spots-screen`). Not a crash. The release gate (T1367) needs `saved-spots` green.

## Work
1. Read the step's screenshot and the scenario (how it leaves the visit page: `input keyevent 4` count, T1317 back behaviour: visit -> spot -> list).
2. Fix the step if the app's back path changed on purpose (T1315/T1317), or the app if a back lands somewhere wrong.
## Acceptance
`node app/tools/testbed/run.mjs saved-spots` passes on a release build.
