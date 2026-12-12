# T1493 lane H — step 8 part 1: the build counter and `make rc` (2026-12-10)

Spec: `spec-build-counter.md`. Owner 12-10: "make our ci/cd fast robust concise and not a limitng factor for our dev".

## Done (this PR)

- `pipeline/build_counter.py`: one counter (`~/.canifishthis/build-counter`) for Play and TestFlight, only rising,
  claimed under a lock above app.json, both stores' last uploads and Play's live highest. Corrupt file: refused.
- `build-apk.sh --play` and `build-ios-testflight.sh` take their number from it (a `BUILD_NUMBER` from `make rc` is
  checked instead); dry runs and `--unsigned` only peek. Before: Android 52, iPhone 51, two counts.
- The stamp carries the rc and the data r-id (`EXPO_PUBLIC_APP_RC`, `EXPO_PUBLIC_DATA_RID`; env, else the tags at
  HEAD); `APP_VERSION.rc` / `.dataRid` in core. No screen changed.
- `make rc` = `pipeline/rc.py`: feeds (if moved) → release --staging --push → site-all → claim → Play internal →
  TestFlight internal (`--no-distribute`) → `app/dist/rc/<tag>/what-to-test.txt`; stops at the first failure with
  `make rc FROM=<step> BUILD_NUMBER=<n>`; `DRY=1` runs each script's own dry run.

## Not verified here (release day: no builds)

- No `make rc`, no store build, no dry run of the release ran in this lane. The first real number will be 53 (seeded
  from play-last-version-code 52) on both stores.
- TestFlight is not asked for its highest number (only the local `testflight-last-build`): a build uploaded from
  another machine would not be seen.

## Next

1. **Settings shows version, rc, commit, data r-id** (AGENTS 34d): 2-4 options built in the app and shot (ui-change
   skill), the owner picks. Candidates: A one About line "0.12.0 (build 53) rc.3 · a1b2c3d · data r-5fdc1a"; B a
   tap-to-copy block for feedback; C a "Build details" row that opens; D only on staging builds. The data r-id shown
   should be the LIVE one the app holds (it can move after install) beside the build's own.
2. "What to test" into the stores: TestFlight `whatToTestFor` and Play internal notes. Ask first: Play's promote copies
   internal notes to Closed, and TestFlight external testers would read commit subjects.
3. Feedback "Fixed in" reads the rc tag (`tester-feedback` log).
4. Each rc's AAB, R8 mapping, IPA and shots to a private R2 bucket per tag (§ 7.8; owner: the bucket and scoped keys;
   the upload path keeps no IPA today).
5. PR builds (`0.12.1-pr735.1`, § 7.7) claim from the same counter; App Store Connect's highest as the iPhone floor.
