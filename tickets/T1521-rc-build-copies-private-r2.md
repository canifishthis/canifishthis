# T1521 — keep each rc's builds and shots in a private R2 bucket

Status: POSTPONED — owner 2026-12-10: "later make sure to ticket it. for later"

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1521 | each rc's AAB, R8 mapping, IPA and store shots kept in a private R2 bucket per tag | POSTPONED | — | owner: say when; then the bucket + a scoped token (owner), the upload (Claude) |

Release: future
Affects: repo only

Source: T1493 plan § 7 answer 8 (owner 2026-12-09: every rc/prod build and its store shots kept in a private R2
folder per tag, access keys rotated) and step 8 (`tickets/T1493-files/spec-build-counter.md` § "Kept in private R2",
`lane-h.md` Next 4). Asked 12-10 whether to do it now; the owner said later.

## What

After both uploads of `make rc`, put `app/dist/apk/<aab>`, its R8 mapping, the IPA and the build's store shots in a
PRIVATE bucket `canifishthis-builds/rc/<tag>/` with a `build.json` (build number, commit, data r-id, sha256 of each).
Prod builds the same under `prod/<tag>/`.

## Needs

- Owner: the private bucket and an R2 token scoped to it only (rotated), saved on the Mac.
- Claude: keep the IPA on the upload path (today only `--no-upload` exports one), the upload step in `pipeline/rc.py`,
  tier-0 tests; a failed put stops the rc with a resume line (the builds are already in the stores).
