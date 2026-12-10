# T1493 lane P — step 8 rest: PR builds on the internal tracks, App Store Connect's floor (2026-12-10)

Spec: `spec-build-counter.md` § PR builds. Owner 12-09 (§ 7 answer 7): PR builds to Play **internal** ("i am only person
in internal") and TestFlight internal, "install normally through tracks and show as an update", the same rising counter,
named like `0.12.1-pr735.1`, no git tag, the PR comment records build and commit.

## Done (this PR)

- `make pr-build PR=<n>` = `pipeline/pr_build.py`: PR open / into main / not a fork → CI green on the head (`--strict`)
  → detached temp worktree at the head (set up, removed at the end; its `data/sourcemaps/` copied back) → claim one
  number above max(Play, App Store Connect) → label + PR comment → Play internal → TestFlight internal → comment "on
  both" → TestFlight What to Test (internal form only). Stops at the first failure with `FROM=<step> BUILD_NUMBER=<n>`;
  the comment then says where it stopped. `DRY=1` runs each script's dry run, peeks, posts nothing.
- The label's k: one above every earlier k in the PR's own build comments (survives machines; a failed build keeps its
  k like its number). Chosen over a file in `~/.canifishthis`: a second Mac would count again from 1.
- `--pr-build=<label>` in `build-apk.sh` / `build-ios-testflight.sh`: refused with `--production`, `--unsigned`, a
  track other than internal, `--publish-only`, `--continue-kept`, iOS without `--no-distribute`, a label not of
  app.json's version, no `BUILD_NUMBER`. Version files: Android writes `play/<versionCode>.json` (per build: an older
  install Play offers this build reads it, else it reports a failure), never `play.json`; iOS writes neither
  `app/ios/<version>.json` nor `appstore.json` (one per version: they hold the release's notes). No email (the PR
  comment is the record). versionName = label (nothing in the app reads it).
- App Store Connect's highest build (`testflight-distribute.mjs --max-build`, JWT ES256 from `asc-api-key.json`) is
  the iPhone's floor in `build-ios-testflight.sh`, `make rc` and `make pr-build`; `--no-asc-floor=<reason>` /
  `NO_ASC_FLOOR=` escape, printed.
- Core: `resolveAppVersion` takes the pr form; About's "Test version" row shows `pr735.1` (value only, no new row).

## Review round (second review of #789, no blockers; fixed)

- A PR head whose build scripts lack the `--pr-build=*)` arm is refused before the claim (they would drop the flag and
  make a normal staging upload); so are heads named `release/*` and bot authors (`is_bot`, `[bot]`, `app/…`).
- Build comments count only when written by the gh login running it (`gh api user`); comments are read as raw pages.
- `FROM=` takes only a number the PR's own comments record, unless `UNRECORDED_BUILD="<why>"`.
- The worktree's removal never raises (WARNING + `git worktree prune`); stale `$TMPDIR/pr-build-*` over a day go at
  the next start; TestFlight notes live in the temp folder. `NO_ASC_FLOOR` / `UNRECORDED_BUILD` reach Python through
  the environment (`export` in the Makefile), never a shell line.
- Tests now run both scripts' PR path past the lock under stand-ins (no commit, no tag, only `play/<code>.json` put,
  no play.json, no app/ios put, no email, no last-sha), the real git fetch / sha check / worktree, and the real
  comment parsing with a stand-in `gh`.

## Not verified here (no store build, no upload)

- No real PR build, no Play or App Store Connect call. `--max-build` is tested with a mocked API only: its first real
  answer should be at least `testflight-last-build` (51).
- The `versionName` rewrite assumes prebuild writes `versionName "<x.y.z>"` in `android/app/build.gradle` (it refuses
  otherwise, before Gradle). TestFlight internal testers get the build only if the internal group has automatic
  distribution on.
- `gh api` comment post / edit ran only mocked; a dry run reads the PR and its comments for real.

## Next

1. The owner's first `make pr-build PR=<n> DRY=1`, then `make pr-build PR=<n>`.
2. Concurrent PR builds of one PR would both take the same k (the comment is posted after the claim): one at a time.
