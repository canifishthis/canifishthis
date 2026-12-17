# T1338 — Spots: drop the pre-0.11.0 spots file from the phone backup

Status: IN PROGRESS — built in the cloud (9eec334ec); left (Claude): PR review, the Mac arms it; 0.11.0 has shipped, so the old file can go (owner 2026-12-17: batch B2)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1338 | Spots: drop the pre-0.11.0 spots file from the phone backup | IN PROGRESS | 9eec334ec | PR open; the Mac arms it |

Release: this release
Affects: mobile app

Why: T1317 stores spots in `spots/spots-v2.spots` and converts the old `spots/spots.spots` once, never changing it. The old
file stays in Android's backup for 0.11.0 only, so a phone restored from a backup made before 0.11.0 still converts.
Work: remove `spots/spots.spots` and `spots/spots.spots.bak` from `app/apps/mobile/plugins/with-backup-rules.js` `SPOTS`
and `app/packages/data/src/spots/backupRecords.ts` `RECORDS` (its test: `backupSet.native.test.ts`); update
`app/tools/backup-rules.test.ts`. The file stays on the phone; the store reads it only while neither the new file nor the
`spots-v2.converted` marker exists.
Acceptance: the generated rules no longer name `spots.spots`; the tests pass.
Depends: T1317 (shipped in 0.11.0). Size: S. Owner: no.
