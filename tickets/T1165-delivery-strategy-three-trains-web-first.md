# T1165 — Delivery strategy: data, web and native trains; web first behind build-time flags; a data contract that never strands a phone

Status: OPEN — the owner's main priority (2026-11-25); the first patch after 0.10.0 is the "speed release" and its trial
CI/CD part folded into T1493 (owner 2026-12-09): the web-only release path, build-time flags, the data-floor check in CI; see tickets/T1493-files/folded.md. The rest stays here.

Holds the release tooling leftovers family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1165 | Delivery strategy: data, web and native trains; web first behind build-time flags; a data contract that never strands a phone | OPEN — the owner's main priority (2026-11-25); the first patch after 0.10.0 is the "speed release" and its trial | — | roadmap order + speed release scope; web-only release path, build-time flags, data-contract floor + old readers in CI; measure native churn before OTA; with T1133, T1144, T1159, T1161; plus T993, T1067, T995 (merged) |

Source: owner 2026-11-25 night (planning chat), verbatim: "i think our main priority will be improving
development speed and how much small releases are effecting that. we can put more features into each release so it
has less ci/cd? plus try to speed it up. we need to figure out the best strat here right now we are being limited
by our builds and release etc". To "two trains / one bigger train / keep small releases, sped up": "could we do
option 1 but also allow for option 3 like right now we will need a lot of changes before app release getting all
our features out but doing some stuff in web first will help with this as long as datatypes dont mismatch forcing
app releases?? either way speed it up. then things that can be devloped in web should be ... make sense? what is
industry standard for fast rolling developement and release". First patch: "you can choose best option" (the
planning chat chose the speed release, with the Creston fix as its one data change). And: "scope the ci/cd changhes
including speeding it up too". Notes: `tickets/archive/night-notes-2026-11-25.tar.gz` `delivery-strategy.md`, `release-timeline.md`,
`ci-merge-queue.md`, `ci-speed-build-plan.md`, `ship-workflow-design.md`, `fewer-questions.md`.

## What was measured
- The machine work of a release is small (about 4 h of 17.1 h for 0.9.0); late scope, late answers and waiting
  cost the most (T1159). A code PR takes 40 min because the same tests run three times (T1144). The 37 code PRs of
  0.9.0 took a median 24.7 h from merge to production data.
- **The web cannot ship without the phones today:** any change under `app/` bumps the app version and the runbook
  then builds both phones (`release-by-hand.md:80-81`). A data-only release exists; a web-only one does not.
- **Over-the-air phone updates fit less than hoped:** 20 of the 32 app versions since 0.4.0 changed native code or
  config, and every version since 0.8.3 did; an update is about 2.5 MB. Apple allows downloaded interpreted code
  within the app's purpose, and guideline 2.5.2 bars code that adds features; Google's rule clearly allows it.
- **The data contract has two blind spots:** the release gate does not check the answers-section versions or the
  list of required files, though the app does; nothing stops a data release from cutting off the phones in use.

## The strategy (the industry pattern, fitted to one owner and agents)
Trunk-based merges behind fast CI; unfinished features merged switched off; the web deploys often; phones ride a
slower train; versioned data with a test that the oldest supported app reads the newest data.
1. Three trains: **data** (any day, one approval once T1133 exists), **web** (as often as daily, one click),
   **native store builds** (batched every three to four weeks). Small releases stay allowed on the data and web
   trains; the store train is where more per release pays off.
2. A web-only release path: `release --cut --web` (S), so a web change does not force phone builds.
3. Build-time release flags only (S–M; no third-party service): a half-built feature merges off, ships to the
   web first, and reaches the phones at their next train; a flag is removed when the feature is on everywhere.
4. The data contract: a "floor" (the oldest app version in use that a data release must keep working) that stops
   a release; an additive-only test for the formats; the old app readers since the floor run in CI against the
   committed mini release; the gate checks the answers-section versions and the required-files list.
5. OTA: measure how often native code changes for two weeks after the trains exist, then decide; if yes, for
   fixes only, from the release branch, self-hosted and signed.
6. Public PR previews of the web app on staging data.
The first patch after 0.10.0 is the speed release: T1144's CI changes, T1159, T1161, the first steps of T1133
and of this ticket, T1160's key scoping, and T1149's Creston fix as the one data change; its cut-to-production
time and question count are compared with 0.10.0's.

## Acceptance
A web-only change reaches production without a phone build; a data release that would strand the floor app
version is refused by a check (mutation); the speed release's numbers are in T1159. Severity: the owner's main
priority. Model: Opus for the contract and release tooling. Size: L across lanes. Owner: the picks below.

## 2026-11-25 late: 0.10.0 is held and will be re-cut bigger; the order from here
Owner, verbatim: "could we maybe hold this release and start doing changes then have a bigger release in a bit?";
"lets hold off on web release then until we speed this up because then release will be wuciker? no reason it
should b 4 hours from now"; "we can redo release later and also add on other changes to the release. like
hardening items and patches."; "since we are holidng release maybe we could have the markdown cut and repo move
chats finish their items?". Dialog picks: live faults (Creston among them) wait: "Yes, wait; speed first
(Recommended)"; overnight: "Skip staging; finish clean-up + repo-move (Recommended)".
So: no 0.10.0 candidate went to staging; its fixes are on main (T1146 #264, T1145 #260, the privacy wording #270;
T1140 #265 merging); `release/0.10.0` is retired as a release (the branch and tags are kept; the 0.10.0 chat
lists what is only on it). The next candidate is cut from main AFTER the speed work, with the hardening items and
patches added, on the faster path; the App Store submit and the Play build ride it. A speed build chat
(`bc-freshwater-fishing-regulations-ae`, restart page retired 2026-12-03) started the same night
with: the PR title check, keep-awake (T1161), parallel pipeline tests and no third run (T1144), then T1135.
The three deep looks he asked for are folded into T1171 (data build), T1135 (the checks after a build) and T1063
(phone builds), with T1170 (the MapLibre library as a stored build).

## Merged in 2026-12-04 (T1412)
The owner approved these merges on 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T993 — Document and clean up every release / CI / CD process, so a HUMAN can release by following it
(from T993-smoother-release-run.md; IN PROGRESS; commit T992; plan item 11, the one human runbook `docs/runbooks/release-by-hand.md`, IN REVIEW, reviewed 2026-11-22 by a second agent; Size L.)
Owner words carried verbatim: 2026-11-21 (during the 0.8.5 staging release): "we need to have a ticket to make the review process smoother we always have so many issues we need to fix...". Scope widened: "In the same ticket we want to make it so a human could release following a well documented process with a lot of those checks handling the items that need to be done etc. the ticket should be about documenting and cleaning up all the processes ci/cd etc etc". New chat: "Do t993 and t978 and look for other build/ audit related tickrts that match this which should go into this chat too. Would be nice to make everything more streamline and fast so future tickets are easier to work on for releases. This won't lead to a full release yet. The real release 0.8.6 will want more stuff in it but this is for this chat"; second answer (all four groups: release gates T791 rest, T788 rest; test isolation T777, T792 B, T768 rest; cleanup T987, T661 item 3; faster suites T866, T931, T736, T485 step 3): "You could also get an agent to do a basic audit for non standard practices or issues with the flow of data etc. we want to make our code production level. Also clean up gha workflows and make sure we just waste less time with bad ci/cd of failed runs." (the audit is T994). Dialog: "generally we want to change stuff to be best practice in industry" — "PRs + required checks (Recommended)"; pre-push hook "Yes, versioned hook (Recommended)" (`core.hooksPath`, `git push --no-verify` the emergency skip); GitHub Actions cleanup: "clean up the old workflows and old gha. We want a nice clean repo". Owner answers 2026-11-22: (1) CONFIRM_PROD: "only me unless i say otherwise that time" (the production website, feeds worker and data are owner steps; Claude prepares and hands over the exact command); (2) closed testing gets the PRODUCTION Android build ("Production build (Rec.)"); (3) version: "let it be 0.9 but we wont release yet until we have more stuff from next chat in it". Deleted workflows: staging-security.yml + staging-smoke.yml ("Delete both (Recommended)"); Copilot agent "No, remove it (Recommended)".
Done: GHA cleanup 2026-11-21 (8,399 runs deleted, caches 10.4 GB to 1.24 GB, retention 90 to 30 days); G1 workflows (`lane/t993-g1-gha`; 8c1228707, 77ee9ca7d, 8a89a73a9: docs-ci, app-ci split `gates` / `vitest` / `bundles`, `feeds-worker-ci.yml`, `WaterScreen.unnamed` timeout, `TZ: America/Vancouver`, action bumps, partial clone, T994 6 / 7; shape pinned in `test_workflow_pins.py`); G3 deploy gates (a3ca419e2: T788 #1, #4, #5, #11 `heavy.sh` disk floor; `test_deploy_gates.py`); G2 release command (ea6d534f2, 60ed4ac17, d3272d735, d0f0d6ab1, 31d770acf, 5d6478a09: plan 2, 4, 9, 8 `pipeline/release_attribute.py`, 15, 16, 7 `scripts/before_push.py`; T788 #2, #8, #10; rc 76); T768 lane (ff946c86e, c5d66fccc, 1716bcb87, f8916d70f); plan 5 b644b39c2; plan 11 the runbook plus `docs/runbooks/release-gates-explained.md`, `release.md` and `PRODUCTION.md`.
LEFT: the owner picks or drops the eight simplification ideas at the end of `release-gates-explained.md` and reads and tries the runbook; other lanes T866, T978, T987, item 17 (with T485 / T736); plan 6 tests never read machine state (autouse sandbox for curated and generated roots; data tests by marker; data checks move from the app build's fast-fail to the release preflight; lanes T777, T792 B); plan 17 run timing off the release path (monthly worker-started refresh `feeds-runtiming.yml`, the smoke's slow-connection prompt `app/tools/smoke-staging.mjs`); plan 7's versioned pre-push hook (the owner's call); plan 4 real-data rehearsal (`--dry-run --build --rehearse-follows`) not run; data tier's time on a candidate not measured; `regulations.versions` / layout versions not app-gated; stop 7 (Lost Lagoon) would now STOP (T981 changed reach code); T768's `absent` kind is T1002 (in T667); the claude.ai doc twin of the runbook (https://claude.ai/artifact/5r4yEqNwqygin1oKo5Zxjk) still has the 2026-11-18 text, sync it; unverified on a runner: the `filter: blob:none` clone with `git show <commit>:<path>`, the composite action's working directories, saved minutes; `gh workflow disable feeds-sync-inputs.yml` needs the token; turning the Copilot agent off in the repo's Copilot settings is the owner's; not caught by the data-path grep: `pieces_gate.py:156` `Path("data/release")` default; never measured: local durations of fast-fail, the fresh copy and `pnpm check`, whether pytest-xdist or vitest sharding is safe, the partial-clone saving.

### T1067 — Release tooling gaps: `app_reads --check` on a format change, and `answers_diff`'s licence keys and count
(from T1067-release-tooling-gaps-app-reads-answers-diff.md; OPEN, no commits; from the 0.9.1 chat's finds on T1048, T1030, T1020; Opus, S-M, severity low to medium.)
LEFT: (1) on main a format change fails `app_reads --check` for the old app version with no clean way out: give it a recorded, reviewed step (before the first format change); (2) `LIC_KEYS` in `answers_diff` lacks the licensing refs `alt`, `displaced_by`, `displaced`, `also_printed`; (3) `answers_diff` treats a licence `when` change as wording only; (4) "N waters changed" prints no thousands separator and the count is against the immediate predecessor only (a phone that skipped a release sees too few; goes with the owner's T1030 answer). Tests per item.

### T995 — Branch structure: `main` is the protected trunk; PRs with required checks; release branches and tags
(from T995-branch-structure-main-trunk.md; PARTIAL; built c374b91fd (lane ci/T995-main-trunk + review/T995), d4eae5b46, PR #5 65d5d6843, PR #8; `main` = trunk since 2026-11-22; depends on T993 G1, G2.)
Owner 2026-11-21, verbatim: "Also we could rethink our git branch structure to have a more real branching structure ?" and "generally we want to change stuff to be best practice in industry". Dialog answers (all the recommended options): "main is the trunk", "Release branch at lock", "Merge commit". Earlier the same day (T993): "PRs + required checks" and "Yes, versioned hook". Built: `scripts/ci_paths.py` and `app/packages/core/src/repo.ts` pinned equal by `test_ci_paths.py`; every workflow runs on every `pull_request` with a `changes` job and a last job `ok`; hooks `.githooks/pre-push`, `.githooks/commit-msg`; release command `--cut X.Y.Z`, tags `data/<r-id>` + `v<version>`; rulesets main trunk (T995) id 14082789, release branches (T995) 27831606, old dev branch read-only 27831608 until the production feeds worker dispatches on `main`; tag `archive/redesign-stream-sections`; pruned 2026-11-22 (lane L13).
LEFT (Claude): after the 0.9.0 production feeds worker redeploys from `main`, delete `redesign/stream-sections` and `cache/maplibre/fslean-m2`; `ios/START-HERE-ios.md` still names the old branch (history page, left as is); actionlint was not run; open question for T998: a data-only release after the merge-back runs from which branch (app.json's version names an already-merged `release/<v>`)? Acceptance: `main` protected with the checks required; a release cut makes its branch and tags; no script or doc names `redesign/stream-sections` outside history.

## Owner

- [x] 2026-11-25 — Release shape → "could we do option 1 but also allow for option 3 ... doing some stuff in web first will help with this as long as datatypes dont mismatch forcing app releases?? either way speed it up" (2026-11-25); the first patch → "you can choose best option" (2026-11-25; the speed release with the Creston fix)
- [x] 2026-11-25 — Picks (defaults first): data, web and native trains now, over-the-air updates only after two weeks of measuring; web production: one click a day / automatic for web-only changes; public PR previews on staging data: yes / no; flags: build-time only / also remote; the floor rule stops a release / only warns; old readers kept since the floor; OTA, if ever, for fixes only. → "Yes, the recommended set" (2026-11-26 00:45); web production → "Automatic for web-only changes" (2026-11-25 23:27)
- [x] 2026-11-25 — Hold 0.10.0 and re-cut it bigger after the speed work → "lets hold off on web release then until we speed this up ..."; "we can redo release later and also add on other changes to the release. like hardening items and patches." (2026-11-25)
- [x] 2026-11-26 — The four speed items (the web-only release path and the data floor check, T1165; the pre-cut gate, T1159; the first steps of T1133; the public GitHub Release file for the MapLibre library, T1170) → "Yes to all four" (2026-11-26; also "Yes to all four; relay it", 2026-11-26 01:54)
- [ ] 2026-11-21 — Pick or drop the eight simplification ideas at the end of `docs/runbooks/release-gates-explained.md`. (from T993)
