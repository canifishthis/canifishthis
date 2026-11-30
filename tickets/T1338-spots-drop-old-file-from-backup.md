# T1338 — Spots: drop the pre-0.11.0 spots file from the phone backup

Status: OPEN — waits for the release after 0.11.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1338 | Spots: drop the pre-0.11.0 spots file from the phone backup | OPEN | — | the release after 0.11.0: take `spots.spots` (+ `.bak`) out of the backup lists |

Why: T1317 stores spots in `spots/spots-v2.spots` and converts the old `spots/spots.spots` once, never changing it. The old
file stays in Android's backup for 0.11.0 only, so a phone restored from a backup made before 0.11.0 still converts.
Work: remove `spots/spots.spots` and `spots/spots.spots.bak` from `app/apps/mobile/plugins/with-backup-rules.js` `SPOTS`
and `app/packages/data/src/spots/backupSet.native.ts` `RECORDS`; update `app/tools/backup-rules.test.ts`. The file itself
stays on the phone and the store still reads it when no new file exists (an old backup restored by hand).
Acceptance: the generated rules no longer name `spots.spots`; the tests pass.
Depends: T1317 (shipped in 0.11.0). Size: S. Owner: no.
