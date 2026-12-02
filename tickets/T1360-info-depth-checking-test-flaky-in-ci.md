# T1360 — The Info picker's "Checking" depth test fails under CI load

Status: OPEN — left (Claude): find the race and fix it; never loosen the assertion (W46)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1360 | The Info picker's "Checking" depth test fails under CI load | OPEN | — | find the race in the test or the cell and fix it |

Seen 2026-12-02 in the merge queue for #530 (T1299; run 46794719593, vitest 2/4). `packages/ui-native/src/T1189.info-depth.shell.test.tsx` >
"while the file is read the Depth cell says 'Checking' (greyed, busy), never absent and never 'No data yet'": expected
`[ 'true', 'true', true, 'runs runs' ]`, received `[ 'true', 'true', true, 'plain plain' ]`. The same test passed in that PR's own
checks, in its before_pr, and 5 of 5 times locally. The re-queued run merged. #530 touched nothing on the Info picker.
