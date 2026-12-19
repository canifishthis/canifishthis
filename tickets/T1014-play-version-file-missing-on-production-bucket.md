# T1014 — Play update check: production phones read `play/43.json`, which only the staging bucket holds (HTTP 404)

Status: OPEN — code merged (#1066, B8); only the owner's production R2 copy is left (command in the Owner block).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1014 | Play update check: production phones read `app/android/play/43.json`, which only the staging bucket holds (HTTP 404) | OPEN — next release batch | | owner: copy 43.json to production R2; build-apk.sh --play to both buckets |

Release: this release
Affects: mobile app

Source: T1005 triage, crash kind `804e01a3d7d4fd97` (production, 3 Android 0.8.4 phones, build 42 c1f14c1, 2026-11-22
01:53–18:08 UTC): `HTTP 404 for …` in `readJson` (`apps/mobile/src/appUpdater.native.ts` `STORE_FILES`).

## What happens
The Play update check (T894) asks Play which build it offers (`availableVersionCode`) and reads that build's notes from
OUR data origin, `<data>/app/android/play/<versionCode>.json`. Play offers versionCode 43 (0.8.5, sha 558c527) to the
0.8.4 production phones on Internal / Closed: build 43 is a STAGING-data build put on the same tracks. Its version file
went only to the staging bucket (`deploy/staging/build-apk.sh --play` publishes to the bucket of the build's own
environment): `data-staging.canifishthis.ca/app/android/play/43.json` is 200, `data.canifishthis.ca/…/43.json` is 404
(checked 2026-11-22; production holds 42.json). Every check on those phones fails and is reported; they cannot show
"What's new in 0.8.5".

## Work
1. Now (owner, production R2): copy the staging file to production, e.g.
   `curl -s https://data-staging.canifishthis.ca/app/android/play/43.json > /tmp/43.json && npx --prefix app wrangler r2 object put --remote bc-fishing-regulations/app/android/play/43.json --file /tmp/43.json --content-type application/json --cache-control no-cache`.
2. `build-apk.sh --play` (lane that owns the Android build scripts): every Play upload's `play/<versionCode>.json` goes to
   BOTH buckets — a phone of either environment on that track is offered it. `play.json` (the last upload, read by 0.8.1
   installs) stays per environment.
3. A test (or the script's dry run) that names both destinations.

**2026-12-16 (batch B8, 1.0.1): items 2 and 3 are in code.** `deploy/staging/build-apk.sh` puts `play/<versionCode>.json` to the
build's own bucket AND the other environment's, in the full build and in `--publish-only` (`put_play_other_env`); `play.json`
stays per environment. Production R2 is written only with `CONFIRM_PROD=canifishthis.ca` (A7); without it the script
prints the exact command, loudly, and the build still finishes. The dry run names both destinations; test:
`pipeline/tests/test_pr_build.py::test_build_apk_publishes_the_per_build_play_file_to_both_buckets_...`. Item 1 stays the
owner's (production R2): nothing was written.

Depends: none. Size: S. Owner: item 1 (production R2).

## Owner

- [ ] 2026-11-22 — Run (production R2, CONFIRM_PROD): `curl -fsS https://data-staging.canifishthis.ca/app/android/play/43.json -o /tmp/43.json && CONFIRM_PROD=canifishthis.ca npx --prefix app wrangler r2 object put --remote bc-fishing-regulations/app/android/play/43.json --file /tmp/43.json --content-type application/json --cache-control no-cache` (check `curl -sI https://data.canifishthis.ca/app/android/play/43.json` is 200 after; older builds the same way if a production phone still reports a 404). Copy the Play version file this ticket names from the staging bucket to production R2 (CONFIRM_PROD): 3 production phones get a 404 on their update check. Skip if it was done with the 0.10.0 production commands.
