# T1493 step 8 part 1 — the build counter and `make rc` (spec, lane H, 2026-12-10)

Owner 12-10: "make our ci/cd fast robust concise and not a limitng factor for our dev". Plan § 3, § 4 step 8, § 7
answers 3 (rc on demand), 4, 7 (PR builds take the next number from the same counter), 8 (rc builds kept in private R2).
Guards: G9 (the rc runs on the Mac, the rc tag is the release's output), G13 (on demand; never the parser), W48 (build
numbers only go up), 34b (R8 stays in build-apk.sh, untouched), 34d (no UI in this part).

## What

1. **One build counter, both stores.** Today Android takes max(app.json versionCode, `~/.canifishthis/play-last-version-code`,
   Play's highest) + 1 and iOS takes max(app.json ios.buildNumber, `~/.canifishthis/testflight-last-build`) + 1: two
   counts (52 and 51 on 12-10). From now on one file, `~/.canifishthis/build-counter` (one integer), is the last number
   handed out. `pipeline/build_counter.py` claims the next one: max(counter, app.json's two numbers, both store files,
   a `--floor` the caller read live, e.g. Play's `--max-version-code`) + 1, written under a lock, printed.
   One rc build = one number on BOTH stores (Android 53 and iPhone 53 are the same commit).
2. **The build says what it is, as data.** The version stamp (`version-stamp.js`) adds `EXPO_PUBLIC_APP_RC`
   (`v0.12.0-rc.3`) and `EXPO_PUBLIC_DATA_RID` (`r-…`): from the environment (`make rc` sets both), else the tags at
   HEAD (`v*-rc.*`, `data/r-*`), else empty. `resolveAppVersion` carries them as `rc` / `dataRid`, validated. Nothing
   on screen changes: About's line and the request headers stay as they are.
3. **`make rc`** (`pipeline/rc.py`): on the Mac, on demand, in order, stopping at the first failure with its `next:`:
   feeds worker (only when `app/workers/feeds` moved since the last rc) → `release --staging --push` (stages 1-7; it
   tags `data/<r-id>` + `v<x.y.z>-rc.N`) → `deploy/staging/site-all.sh` → claim ONE number → `build-apk.sh --play`
   (Play internal, staging data) and `build-ios-testflight.sh --no-distribute` (TestFlight internal), both with
   `BUILD_NUMBER`, `EXPO_PUBLIC_APP_RC`, `EXPO_PUBLIC_DATA_RID`. Then it writes `app/dist/rc/<tag>/what-to-test.txt`
   (feat/fix/perf subjects since the previous `v*` tag, scope kept as the ticket) and prints it and the next command.
   Every gate stays in the script that owns it (preflight, CI, fast-fail, rc-check, R8, 16 KB, release-gate):
   rc.py only orders them. `--dry-run` runs each step's own dry run and claims nothing.

## Shape

- `python -m pipeline.build_counter peek|claim [--floor N]`, `check N --platform android|ios [--floor N]`.
- `build-apk.sh --play`: `BUILD_NUMBER` set → `check` it, else `claim --floor $ONPLAY` (dry run: `peek`).
- `build-ios-testflight.sh`: the same, its live floor App Store Connect's highest build (lane P:
  `testflight-distribute.mjs --max-build`, every version, expired too); cannot ask = stop, `--no-asc-floor=<reason>`
  goes on, printed. `make rc` and `make pr-build` claim above max(Play's, App Store Connect's) (`NO_ASC_FLOOR="<why>"`).
- The store files (`play-last-version-code`, `testflight-last-build`) stay: the scripts write them after an upload.

## PR builds (lane P, § 7.7: `make pr-build PR=<n>`, `pipeline/pr_build.py`)

Open PR into main, not a fork, not release/*, not a bot's, CI green on its head (`ci_status.py --strict`) → a detached temp worktree at the head
(`worktree-setup.sh`) → claim ONE number → label `<app.json version>-pr<N>.<k>` (k from the PR's own build comments:
`<!-- pr-build label=… build=… sha=… -->` by our gh login only, posted at the claim, edited at the end; a head whose
scripts lack `--pr-build` is refused) → `build-apk.sh --play --pr-build=<label>`
→ `build-ios-testflight.sh --no-distribute --pr-build=<label>` → comment "on both" → TestFlight internal What to Test.
The label rides `EXPO_PUBLIC_APP_RC` (core accepts `v<x.y.z>-rc.<n>` or `<x.y.z>-pr<n>.<k>`; About shows `pr735.1`) and
is the AAB's versionName; CFBundleShortVersionString and app.json's version stay x.y.z. `--pr-build` never commits,
tags, emails, or writes play.json / app/ios/*.json / last-sha files, and skips the changelog and rc checks (said); it
writes play/<versionCode>.json and both store counters. Reruns: `FROM=android|ios|done|notes BUILD_NUMBER=<n>` (the
label from the comment; refused when the PR head moved, or when no comment names the number unless
`UNRECORDED_BUILD="<why>"`). Notes: `lane-p.md`.

## Fails closed

- The counter file holds anything but one positive integer: refused, naming the file (never re-seeded silently).
- No counter file: seeded from the max of every source and said in one line (first run on a machine).
- `check N`: refused when N is above the counter (not claimed) or ≤ that platform's last upload or the floor.
- `make rc` refuses: not on `release/<x.y.z>`; after the release, HEAD carries no `v*-rc.*` or no `data/r-*` tag (a
  data-only release has no app rc); any step's non-zero exit stops it, the later steps not run.
- A failed build after a claim burns its number: gaps are allowed, reuse never is.

## Kept in private R2 (§ 7.8): specified, not built

After both uploads, `app/dist/apk/<aab>`, its R8 mapping, the IPA (`--no-upload` export is the only local copy today:
the upload path keeps none) and the build's shots go to a PRIVATE bucket `canifishthis-builds/rc/<tag>/` with a
`build.json` (number, commit, r-id, sha256 of each). Needs the owner: the bucket, its own scoped keys (rotated), and
the IPA kept from the upload path. Next step, not this PR.

## Proof

Tier 0 tests: `pipeline/tests/test_build_counter.py` (rises, seeds, corrupt file refused, check refuses ≤ last and
unclaimed, lock), `pipeline/tests/test_rc.py` (step order, stop on failure, What to test, refusals),
`app/tools/app-version.test.ts` (rc + r-id stamped and validated). The plan's proof (an rc reaches both internal
tracks from one command) is the owner's first `make rc`.
