# T1493 — The CI/CD plan (audit 2026-12-09, docs only)

Goal (owner 12-09): one obvious path a person can follow, `make` as the front door, one pipeline, industry standard.
Numbers come from T1493 "Measured"; nothing was re-measured. "~" = from T1493 or a script's own comment; "?" = not timed.

## 1. Every gate today

| # | Stage | Runs | Time | Proves that nothing else does | Verdict |
|---|---|---|---|---|---|
| 1 | `commit-msg` hook | commitlint on the message | <1 s | nothing (CI `commits` job checks the same) | keep (instant, local feedback) |
| 2 | `pre-push` hook (`before_push.py --changed --no-tier`) | CI's pipeline steps + tests the change reaches + ticket guard | ~9 min on #729 | nothing: a subset of 3 and 4 | merge into `make check`; hook becomes the 30 s lint/ticket subset |
| 3 | `before_pr.sh` (full) | changed-area steps again, then whole vitest + pipeline no-data tier | 656 s PASS / 715 s FAIL | nothing CI does not also run; it is a local copy of CI | merge into PR CI; keep as optional `make check` |
| 4 | `before_pr.sh` docs-only | docs checks | 16 s | nothing (docs-ci) | merge into `make check` |
| 5 | PR CI: `app-ci` (changes, gates, vitest, bundles, ok) | app gates, vitest, bundle build | ? (≤25 min timeouts) | the authority for app code | **keep: the one authority**, add caching |
| 6 | PR CI: `pipeline-ci` (changes, check, tests sharded) | pipeline steps, no-data tier, path scanners | ? (≤30 min) | the authority for pipeline code | **keep**, add caching |
| 7 | PR CI: `docs-ci` (ledger, commits) | ticket ledger, Conventional Commits, title ≤100 | ? (≤8 min) | ticket ledger integrity | **keep** |
| 8 | PR CI: `feeds-worker-ci` | worker tests | ? (≤15 min) | the worker (`REPORT_SALT`) | **keep** |
| 9 | `mutation.yml` (PR, report-only) | mutation report, 900 s budget | ~15 min, not required | test strength | keep, report-only; nightly-able |
| 10 | merge queue (`merge_group` on 5-8) | the same jobs on the merged result | same as 5-8 | main stays green after a merge | **keep**; it makes 3 redundant |
| 11 | push to `main` / `release/**` (5-8 again, path-filtered) | the same jobs on the merge commit | same as 5-8 | nothing the queue did not (same tree) | cut: skip when the tree already passed the queue |
| 12 | release stage 1 preflight: instant checks + `fast-fail.sh` (43 steps) + fresh-copy test run | checks + no-data tier in a temp clone | min-~15 min | inputs on this machine (`data:` steps), a clean clone builds | keep the `data:` and input checks; cut the code re-tests (tree passed CI) |
| 13 | release follows stage (`*.release.test.ts`) | release tests on the candidate | 1297 s (12-09) | the candidate data against the app | keep; key by candidate hash so a rerun skips |
| 14 | release goldens / fixtures re-cut | fixtures on the candidate | ? | data goldens | **keep** (risk list) |
| 15 | `site-all.sh` smoke | the live staging site | ? | SEO titles, the uploaded site | keep; its refusals (dup titles) move into stage 13 |
| 16 | `release-gate.sh` | R8 release APK walked on the emulator | ≤90 min | device: crash/ANR on a real release build | **keep** (only device proof) |
| 17 | `build-apk.sh` / `build-ios-testflight.sh` prechecks | rc tag, changelog, keystore, token, 16 KB alignment | ? | store-bound artefact shape | keep; tag/changelog checks move to the tag step |
| 18 | `feeds-hydat`, `feeds-runtiming`, `store-shots` | dispatch-only jobs (started by the worker) | — | feeds data / screenshots | keep (not gates) |

Today one code change passes 2 → 3 → 5-8 → 10 → 11 → 12 → 13 → 16 → 17: the same suites run 4-5 times.

## 2. Target pipeline

```
 local   make check          lint + typecheck + tests the change reaches (≤3 min); optional, never required
   │     (pre-push hook = the 30 s subset: commitlint, ticket ledger, format)
   ▼
 PR      CI = THE ONE AUTHORITY: app-ci + pipeline-ci + docs-ci + feeds-worker-ci, required, cached
   │     (pnpm store, pip, vitest/pytest caches, keyed on lockfiles); result recorded by git tree hash
   ▼
 queue   merge queue runs the same required jobs on the merged tree (batch size 2-5)
   ▼
 main    always green; a push re-runs nothing whose tree the queue passed
   ▼
 release make release-staging  → tag vX.Y.Z-rc.N on a main commit (or release/x.y for a fix)
   │     tag-driven, reproducible: pinned inputs, digest per stage, no re-test of code the tree passed;
   │     only NEW proofs: data inputs → build → goldens/follows on the candidate → site + smoke
   │     → release-gate (device) → Play internal + TestFlight internal, automatically
   ▼
 prod    owner only: CONFIRM_PROD (A7), behind `make prod` → Play staged rollout 10% → 50% → 100%,
         halt on crash-rate / ANR from Play vitals; TestFlight → App Store phased release
```

Rule of the whole: **each stage proves only what is new to it** (code once in CI; data once in the release; the device
once in release-gate). A tree that passed is never re-tested.

## 3. Branching: "do single-ticket PRs make sense?"

Measured (T1493 item 10): ~27 PRs/day, 102 of 186 docs-only, median 114 lines; each code PR pays ~11 min gate + hook + CI.
The cost is the duplicated local gate, not the PR count. Industry practice (trunk-based, DORA) is small PRs on a trunk
with fast CI and a merge queue.

- **A. Trunk + small PRs, CI the only gate (recommended).** Keep one PR per change; drop the local full gate (3) and the
  hook's suites (2); CI + merge queue decide. Docs/ticket edits ride the code PR. Cheapest per PR; no new process.
- **B. Batch branches per lane** (T1411's "one PR per batch"): one branch, many tickets, one gate. Fewer gates but large
  reviews, late conflicts, and one flake blocks the whole batch.
- **C. A + a daily docs PR:** as A, plus ticket-only edits collect on one `docs/daily` PR merged once a day. Cuts ~100
  PRs/week of pure docs churn, at the cost of tickets lagging main by up to a day.
- **D. Keep today's flow**, only add caching and tree-hash skips (items 1-2). Least change, keeps 4-6.5 h/day of gates.

Recommendation: **A**, with C later if docs PRs still crowd the queue. Traceability stays per commit (ticket id in the
scope, W48), not per PR.

## 4. Migration, ordered by hours saved per day

Each step is one release-sized PR, ships with its own check, and changes nothing else.

1. **CI is the authority; `before_pr.sh --enqueue` becomes "wait for CI, then enqueue".** Removes stage 3's suites
   (656 s × ~15 code PRs/day ≈ 2.5-3 h/day of machine and wait). Branch protection already requires `* ok`.
   Proof: a week of `gate-history.tsv` shows no local full runs and no rise in red merge-queue runs.
2. **Cache CI.** `actions/setup-node` pnpm cache + `actions/cache` for vitest/pytest/.venv keyed on lockfiles; pip
   cache is already on. Proof: CI wall time per PR before/after (from `gh run list`), target −40%.
3. **Tree-hash skip (T1493 item 1).** Record every PASS by tree hash (`gate_proof.py` exists); push-to-main (11),
   release preflight code re-tests (12) and `make check` skip a passed tree. Removes the per-merge re-run on main and the
   preflight's fresh-copy tier on an unchanged tree. Proof: a release preflight on a CI-green tree runs only `data:` steps.
4. **Flakes out (item 2).** Count reruns in `gate-history.tsv`; fix the two named tests; cap vitest workers; quarantine
   label for a known flake with a ticket. Removes ~24 of 36 reds. Proof: <5% red-then-green on the same tree over a week.
5. **Hook slimmed to the 30 s subset.** Removes ~9 min per push and the ssh keepalive problem. Proof: hook median <30 s.
6. **`make` front door (item 9) + `docs/SHIPPING.md` (<60 lines):** `setup` (makes the worktree, links keystore + .venv,
   pnpm install), `check`, `pr`, `release-staging`, `play-internal`, `testflight`, `prod` (prints the owner's command).
   Each prints the next. Proof: a person follows SHIPPING.md in a fresh clone to Play internal with no agent.
7. **Release is tag-driven and resumable (item 6):** every stage-7 input checked in preflight, a rerun resumes at the
   stopped stage, one summary line per stage (item 7), store prechecks read the tag. Removes 3 of the 4 staging reruns
   seen on 0.12.0. Proof: next staging release in one run.
8. **Release-branch PRs through the same `make pr` (item 3)** and ticket ids resolved from `origin/main` (item 4).
   Proof: no hand `gh pr merge --match-head-commit`.
9. **Staged rollout:** Play production as a staged rollout with a halt rule; App Store phased release. Owner's step.

## 4a. RC releases and testing on internal builds (owner 12-09, added mid-audit)

Today an rc is a hand-run release ending in a local Gradle/Xcode build; testers see a new build a few times a week.
Industry practice is continuous delivery to the internal tracks: every green main is installable by testers.

- **One artefact, promoted, never rebuilt.** The rc build (APK/AAB + IPA) is made once from the tag; internal → closed
  → production promotes the same build number (Play track promotion, TestFlight → App Store). What testers tried is
  what ships.
- **rc on a schedule or on demand, not per hand-run release:** `make rc` (or nightly when main changed) tags
  `vX.Y.Z-rc.N`, build number = a counter that only goes up (W48), changelog = the Conventional Commit subjects since
  the last tag, pushed to Play internal + TestFlight internal with the "What to test" text filled from it.
- **Per-PR test builds when wanted:** Play *internal app sharing* takes any signed build with no version bump; a
  `make share-apk` on a PR branch gives the owner a link to install that branch on his phone before merge. Same for an
  iOS build to a TestFlight internal group named for the PR (optional, slower).
- **Testers can tell builds apart:** Settings shows version + rc + short commit; tester feedback names it, and the
  feedback-log "Fixed in" column (tester-feedback rule) reads the rc tag.
- **release-gate (emulator, R8) runs before every internal upload**, as today; a failed rc is never uploaded.
- **Staging data per rc:** the rc points at staging R2; prod data stays the owner's (A7).

Proof: an rc reaches both internal tracks from one command with no hand step; the build number on the phone matches the tag.

## 5. Risks: what must not be lost

- **Data goldens and fixtures re-cut on the candidate** (release, 14): the only data proof; never skipped by a tree hash
  (key it on the candidate's data hash instead).
- **DFO wording / regs answers** (pipeline tests incl. `test_answers_26.py`, follows stage): stay required in CI and the
  release; mutation stays report-only.
- **Keyed data never on prod before both stores carry the build** (release stage ordering): the tag-driven release
  keeps this order check; `make prod` refuses otherwise.
- **16 KB page alignment** (APK build check, T1261) and **R8 on** (34b): stay in `build-apk.sh`; release-gate (16) stays.
- **Mapbox token never printed** and no secret in logs: summary-line logging (step 7) must keep the redaction; CI
  secrets only on dispatch/release jobs, never on PRs from forks.
- **Determinism** (rule 19): caching must key on inputs, never reuse a build across different inputs.
- **`data:` fast-fail steps** read this machine's data: they stay in the release preflight, not CI.
- **Docs budgets / ledger** (docs-ci): stay required.

## 6. Open questions for the owner

1. Branching: **A** trunk + small PRs, CI only gate (rec.) / **B** batch branches / **C** A + daily docs PR / **D** today's flow.
2. Local gate: **A** none required, `make check` optional (rec.) / **B** `make check` required before `make pr` /
   **C** keep `before_pr.sh` full for code PRs only / **D** keep as today.
3. Prod rollout: **A** Play staged 10/50/100 % over 3 days, auto-halt on vitals (rec.) / **B** 20/100 % / **C** 100 % at
   once as today / **D** decide at 1.0.0.
4. CI cost (paid minutes if caching is not enough): **A** stay on free runners, cache only (rec.) / **B** larger
   runners for app-ci / **C** a self-hosted runner on this Mac / **D** shard further on free runners.
5. rc cadence: **A** `make rc` on demand + nightly when main changed (rec.) / **B** every merge to main / **C** on demand
   only / **D** per release only, as today. And per-PR phone builds via Play internal app sharing: wanted or not?
