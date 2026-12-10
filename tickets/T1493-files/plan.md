# T1493 — The CI/CD plan, v3 (2026-12-09)

Goal (owner 12-09): "super streamline and easy so that a human could code and release too. Obvious paths". One
pipeline, `make` the front door, much faster churn. v2 adds: every open CI/CD ticket folded in (`folded.md`, 18
dropped, 8 in part), a greenfield design to check against (`greenfield.md`), rc and internal testing, rollback.
The gate-by-gate audit and the folded tickets' facts are in `gates.md`; two independent reviews' findings are
`guards.md` (G1-G19), rules every step below honours. v3 adds `audit2.md` (test speed, the Mac, ticket overhead,
feeds worker, prod signals: notes on each step), `budgets.md` (line budgets) and `estimates.md` (gains per kind of PR).

**Order (owner 12-09): "ci/cd first then the data build right after then 0.12.1"**: steps 0-10, then step 13 (data
build), then 0.12.1, whose prod release carries step 11.

## 1. The finding

One code change runs the same suites 4-5 times: push hook (~9 min), `before_pr.sh` (656 s), PR CI, the merge queue,
the push to main, then the release preflight and fresh-copy run. Gates ran 4-6.5 h a day; 36 of 123 full runs were
red, 24 of them green again on the same branch within the hour. The PR count is not the cost; the re-runs are.

## 2. Principles (each step below follows them)

1. **CI is the one authority for code.** Nothing local is required beyond a 30 s hook.
2. **Each hash is proved once.** A tree that passed is not re-tested after the merge (the queue's merged tree is a new
   hash, so it always runs: the saving is the push to main and the release preflight); a data candidate is proved
   once per inputs + code hash; each later stage proves only what is new to it: data, then device. Proofs expire (G4).
3. **One artefact, promoted.** The rc build testers install is the build that ships; data is promoted by pointer.
4. **Every command prints the next one**; every failure names its test and its fix, in one line.
5. Kept from the owner: no GitHub schedules (the worker starts workflows), no self-hosted runner on the Mac, heavy
   jobs through heavy.sh, prod only by CONFIRM_PROD (A7), the merge queue, mutation report-only.

## 3. Target pipeline

```
 local   make check     T1: typecheck + tests the change reaches (≤3 min), optional
         pre-push hook  T0 (<30 s): commitlint, ticket ledger, format, secrets scan
   │
 PR      CI = THE AUTHORITY: app-ci, pipeline-ci, docs-ci, worker-ci → one required `ci ok`
   │     cached (pnpm store, pip/uv, vitest/pytest), sharded by measured time, superseded runs cancelled,
   │     docs-only in <2 min; web preview URL for UI changes; PASS recorded by tree hash
 queue   merge queue: the same jobs on the merged tree (exact-tree rule, G3)
 main    always green; the push to main re-runs nothing the queue proved
   │
 rc      make rc   (on the Mac, on demand: GitHub cannot start a Mac build, G9)
   │     data candidate built if inputs/code moved (keyed by candidate hash; slow + needs_* tiers, G6)
   │     → staging R2 pointer → site + smoke → AAB + IPA built once → release-gate (T4) → Play internal +
   │     TestFlight internal, "What to test" from commits; then the rc tag (an output). A failed stage uploads nothing.
 prod    make prod (owner, CONFIRM_PROD, on the Mac): the same AAB/IPA promoted; Play staged, iOS phased; the data
         pointer flips LAST, once every build in rollout meets min_app (G10). Rollback: data back if formats allow
         (G11); app roll-forward hotfix.
```

## 4. Migration, in order (measure, make CI trustworthy, then cut)

Each step is one release-sized PR with its own gate, a spec first where it builds a custom piece (G18), and a
second-agent review where W69 says (G17). "Proof" is a number against step 0's baseline (G19).

0. **Baseline.** Each gate and CI job appends one JSONL line (stage, tree, seconds, result, rerun); `$GITHUB_STEP_SUMMARY`
   on every job; DORA numbers and red-then-green rate recorded. Proof: a weekly table exists before step 1 ships.
1. **Flakes out.** Count red-then-green trees; fix the named ones (T1493 item 2, T1300 A-E, T1265); vitest worker cap,
   per-test timeouts, `--basetemp` per worktree; the RPC timeout with every test passed reruns once; a quarantine label
   opens a ticket, never for G14's tests. Two gates run side by side again. Proof: red-then-green <5 % over a week.
2. **Fast, complete CI.** Lockfile-keyed caches; shards balanced by measured time; superseded PR runs cancelled; one
   required `ci ok` that reports on a skip; a merge-queue batch size chosen from step 0; a `ci-fast` job running every
   fast-fail step that had no CI twin (G1); docs paths a pipeline test reads route to it. Proof: PR CI wall −40 %,
   docs-only <2 min, no 30-run queues.
3. **CI is the authority; hook = T0.** `before_pr.sh --enqueue` waits for CI and enqueues, keeping G8's behaviours; no
   local suites; the hook keeps commitlint, ledger, format, secrets scan (<30 s). Lands only when step 1's rate holds.
   Removes ~2.5-3 h/day plus ~9 min a push. Proof: median PR lead time down; red queue runs not up.
4. **Phone and web look on the PR.** `make phone-shot`: the PR's Mapbox APK on the testbed emulator (session.sh),
   one fixed scenario (spots, map, a water), screenshots + short video to staging R2, linked by `gh pr comment`; part
   of the ui-change proof step. Then a dev-client APK installed once, so a JS-only PR needs a bundle, not a 10 min
   Gradle build. Play internal app sharing for your phone on demand; a Cloudflare preview URL for web UI PRs (staging
   data). Proof: UI PRs carry phone pictures and a web link.
5. **One front door.** `make setup` (worktree; links .venv, keystore, `.env`, run-token, cache; pnpm install; prunes old
   worktrees; installs the `merge=regen` driver), `check`, `pr` (main or release branch, G7), `why-red <PR>`, `rc`,
   `prod`, `rollback-data`; `docs/SHIPPING.md` <60 lines; docs budgets on main with fix-forward (G15); tickets their
   own budget; every line budget per file or per entry, growth archived by a program, totals report-only (`budgets.md`);
   `make clean` / `make doctor` for disk, $TMPDIR and worktrees; ticket claims as refs, restart notes off main
   (audit2.md). Proof: a person follows SHIPPING.md in a fresh clone to Play internal with no agent.
6. **Release resumable, quiet and honest.** Every stage-7 input (`hydat_daily`, basemap) at preflight; fast-fail
   steps tagged CI-provable or machine-state (G2); a rerun resumes at the stopped stage; one summary line per stage;
   follows keyed on the candidate hash; slow/`needs_*` tiers at the candidate (G6); one command lists and re-cuts
   pins, and the data tier names its failing test; SEO refusals before upload; changelog archives itself;
   `rollback-data` with G11's refusal, rehearsed on staging. Proof: the next staging release in one run.
7. **Re-runs cut, by measurement.** First measure what the merge queue with the exact-tree rule (G3) already saves;
   then skip the push-to-main run and the preflight's code re-tests on a proved tree; `release/**` always full (G7);
   ci_status reads the queue run (G5); proofs carry age and workflow (G4). Proof: preflight on a green tree runs only
   machine-state steps.
8. **Build number and continuous rc.** First one counter that only rises, shared by both stores, and Settings shows
   version, rc, commit and data r-id (cheap; tester feedback and rollback need it). Then `make rc` per § 3, on demand
   (G13): one AAB/IPA built on the Mac (16 KB, R8, release-gate stay with the one uploaded build), "What to test" from
   commits, feedback "Fixed in" reads the tag. Proof: an rc reaches both internal tracks from one command.
9. **Staging deploys from tags.** Web, site and worker staging deploy in workflows from the rc tag; prod stays on the
   Mac (G12) until Q8. Proof: staging site/worker match the tag with no hand step.
10. **Supply chain.** Actions pinned by SHA with Dependabot; actionlint + zizmor; gitleaks; `v*` tag ruleset; unused
    secrets deleted; GitHub Environments for staging. CodeQL later (T1160, T1141).
11. **Prod order and staged rollout** at the first prod release after 0.12.1: Play 10/50/100 %, iOS phased, halt on a
    named signal (Play vitals crash rate above the last release's), data flips last (G10). Owner's step.
12. **Later, on a trigger:** `inputs.lock` + mirrored inputs after a licence check (G16) when a second machine or a
    disk loss makes it matter; provenance attestations for runner-built web/worker; mutation daily via the worker;
    vitest 4 (T1174) in its own lane; a self-hosted OTA update channel for the phone (Q7 C) if step 4 is not enough.
13. **Data build speed (T1410, folded; right after step 10).** Per-output keys for deliver, per-region pools for the
    slow atlas steps, input-hash pickles; each built beside the live atlas, proved byte-identical (build_parity.py).
    Planned when we get there, from step 0's stage times (audit2.md lists its open items).

## 5. Branching: "do single-ticket PRs make sense?"

186 PRs in 7 days, 102 docs-only, median 114 lines. Once steps 1-5 land, a code PR costs CI time, not the owner's.

- **A. Trunk + small PRs, CI the only gate (recommended).** One PR per change; ticket and docs edits ride the code
  PR; traceability per commit scope (W48). Industry standard (trunk-based, DORA).
- **B. Batch branches per lane.** Fewer PRs, large reviews, late conflicts, one flake blocks the batch.
- **C. A + one daily docs PR** for ticket-only edits. Fewer queue runs; tickets lag main up to a day.
- **D. Today's flow** with caching only. Keeps hours of gates a day.

## 6. Risks: what must not be lost (the full list with evidence: `guards.md`)

- **Data goldens, fixtures, follows on the candidate:** never skipped by a tree hash; keyed on the candidate hash.
- **DFO wording and regs answers** (`test_answers_26.py`, follows): required in CI and the release.
- **Keyed data never on prod before both stores carry the build:** the rc/prod order keeps it; `make prod` refuses.
- **16 KB page alignment, R8 on (34b), release-gate on the emulator:** stay in the AAB build and before every upload.
- **Mapbox token never printed;** summary lines keep redaction; no secrets on PR runs.
- **Determinism (19):** caches key on inputs; never reuse a build across different inputs.
- **`data:` fast-fail steps** read this Mac's data: release only, not CI.
- **Ticket ledger and title checks** stay required (docs-ci).
- **Folded tickets' open work** lives in `folded.md` until each step closes it.

## 7. Open questions for the owner

1. Branching: **A** trunk + small PRs (rec.) / **B** batch branches / **C** A + daily docs PR / **D** today's flow.
2. Local gate: **A** none required, `make check` optional (rec.) / **B** `make check` required before `make pr` /
   **C** full `before_pr.sh` for code PRs only / **D** as today.
3. rc cadence: **A** on demand, any time main has app changes (rec.; G13) / **B** daily, once the counter and the
   release lock exist / **C** every merge to main / **D** per release, as today.
4. Where store builds run: **A** both on the Mac, one authoritative build (rec.: keeps 16 KB, R8 and release-gate on
   the uploaded build; no keys on GitHub) / **B** Android on GitHub Linux runners / **C** both on GitHub / **D** later.
5. Prod rollout: **A** Play 10/50/100 % over 3 days with a halt rule (rec.) / **B** 20/100 % / **C** 100 % at once /
   **D** decide at 1.0.0.
6. Proving the full build (T1388): **A** nothing beyond the release's own data stage until a second machine needs it
   (rec.) / **B** the Mac posts a signed stamp CI checks / **C** a large GitHub runner (~$2-5, disk-bound) / **D** step 12.
7. Phone look per PR (owner 12-09: "see what mobile looks like with spots etc"): **A** emulator shots + video on the
   PR, then a JS-only dev-client fast path (rec.; the testbed has it all but the posting) / **B** A + Play internal app
   sharing for your phone on demand / **C** a self-hosted update channel: your phone pulls each PR's JS (needs
   expo-updates added and a worker; ~3-5 days) / **D** a streamed-device service (not rec.: third party gets the app
   and the Mapbox token).
8. A7 and workflows: **A** prod stays on the Mac, typed CONFIRM_PROD (rec. for now) / **B** a GitHub Environment
   approval counts as CONFIRM_PROD for site/worker only / **C** for site, worker and data / **D** for everything.
9. AGENTS.md at 450 lines (budgets.md 5): **A** a new rule replaces an old one (rec.) / **B** a core page plus topic
   pages read on demand / **C** archive old rules to a page / **D** raise the cap.
10. Ticket claims and restart notes (audit2.md): **A** claims as git refs, restart notes on a `notes` branch: no PRs
   (rec.) / **B** one daily docs PR / **C** A + B / **D** as today.
