# T1356 — T1189.info-depth.shell.test.tsx fails under load and passes alone

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1356 | T1189.info-depth.shell.test.tsx fails under load and passes alone | OPEN | — | find the wait or the race in the Depth-cell tests; make them wait on the state, not on time |

Source: 2026-12-01, the 0.11 app fixes chat. `app/packages/ui-native/src/T1189.info-depth.shell.test.tsx`, "the Info picker's Depth segment (T1189 lane ii)", failed twice under load, on two unrelated branches:
1. the polish branch's `before_pr.sh` app suite (2 runs of the whole suite on a busy Mac): `TestingLibraryElementError: Unable to find an accessible element with the role "radio" and name "Depth: lakes with a depth survey"`, in "a fresh start asks for nothing; opening Info asks once; with the file th…".
2. #508's CI, `vitest (2/4)`: "while the file is read the Depth cell says 'Checking' (greyed, busy), never absent and never 'No data yet'": `expected [ 'true', 'true', true, 'plain plain' ] to deeply equal [ 'true', 'true', true, 'runs runs' ]`. A re-run of the job passed.
3. 2026-12-01 ~05:00, the T1296 chat's `before_pr.sh` full gate on `feat/T1296-depth-freeze` (5dad6f6fd; its only app change is `app/tools/T1289.depth-bands.test.ts`), the same "Checking" assertion: `expected [ 'true', 'true', true, 'plain plain' ] … 'runs runs'`. Alone, 3 of 3 runs passed; the gate was re-run.
Alone, the file passes: 4 of 4 runs (2 branches, 12 tests each).
## Work
1. Read the file's waits: where a test reads the picker before the file's read has settled (a timer, a `waitFor` with the default timeout, an unawaited promise). 2. Wait on the state the test asserts (the cell is 'Checking', the radio is there), with an explicit timeout in line with the suite's other shell tests. 3. Run the file 20 times under load (two `heavy.sh` jobs running) before and after.
## Acceptance
20 of 20 runs pass under load; the failing assertions above are the ones pinned.
Depends: none. Size: S. Owner: no.
