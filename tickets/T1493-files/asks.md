# T1493 — the first measurements, the owner's asks 0-10 and the coordinator's progress to 12-10 (moved out of the ticket 2026-12-10)

The plan (`plan.md` § 4 steps 0-13) replaced these as the work list; they are kept as written.

## Measured (~/.cache/canifishthis/gate-history.tsv, 2026-12-05 to 12-09, 174 runs)

- A full `before_pr.sh` takes 656 s on a PASS and 715 s on a FAIL, on average. A docs-only one takes 16 s.
- Gates ran 4-6.5 hours a day (12-05 262 min, 12-06 300, 12-07 387, 12-08 324). They run one at a time: two at once
  made `WaterScreen.sources.test.tsx` pass its 40 s timeout (2026-12-09).
- 36 of 123 full runs failed (429 minutes). 21 were the app suite alone; 24 of the 36 passed on the same branch
  within the hour. Some were real fixes, so this does not count the flakes: item 2 starts by counting them.
- 0.12.0 staging took 4 release runs: preflight goldens read LATEST, the binding diff stop, `hydat_daily` missing
  in a fresh clone (found at upload, stage 7), then duplicate SEO titles found only by `site-all.sh`.

## What to do, largest saving first

0. **One pipeline, not eight overlapping gates** (owner 2026-12-09: "I feel there are too many gates and steps that
   do similar things. We should have the testing / release / everything all be more streamline"). One change today
   (#729, the T1425 cherry-pick) went through: the pre-push hook's changed-area tests (18:09-18:18); `before_pr.sh`,
   which ran the same changed-area steps again (294 s) and then the whole app suite and pipeline tier; CI; then the
   release's preflight fast-fail (43 steps), its follows stage (the `*.release.test.ts` suite, 1297 s on 12-09),
   `release-gate.sh` and the Play build's precheck (rc tag, changelog). First write one table of every gate: what
   it runs, its time, and what it proves that no other gate does. Then cut to one place per proof: a tree that
   passed is never re-tested, and each later step only checks what is new to it (data, the bundle, the device).
   The owner picks the cut from that table (options A-D).

1. **One test run per tree.** The pre-push hook, `before_pr.sh` and CI each run the suites. T1422 lets the hook skip
   what a full PASS proved, but the usual order is push first, then the gate. Record every PASS (hook or gate) by
   git tree hash; the other one skips suites that tree already passed. CI stays independent. About 10 min a PR.
2. **Gates that run side by side.** Count the flakes first: rerun the failed trees in `gate-history.tsv`. Then fix
   the app tests that time out under load (per-test timeouts, slow tests, a vitest worker cap per gate), so two
   lanes' gates run at once instead of queueing. Known flake (12-09): `T1189.info-depth.shell.test.tsx` "a kept
   Stocked-or-other layer choice is not overwritten" (expected 'runs runs' to be 'plain surveyed') failed app CI on
   release/0.12.0 7cbd7de7f after passing #729's CI, its gate and the release preflight on the same tree. Second (12-09): `useCorridorSave.native.test.tsx`
   "(review 7) Download saves the stretch on screen" (expected [] to have a length of 1) failed #731's gate and 1 of
   3 runs of the file alone, idle machine: a timing flake in the test itself.
   The ledger job died on #730's merge group with `spawnSync git ENOBUFS`: check-tickets read every commit subject
   through Node's 1 MiB default (main at 1,046,341 bytes); fixed in #730 (maxBuffer 64 MiB, a test that fails without it).
3. **Release-branch PRs through `--enqueue` too.** Today a `release/*` PR needs `--title --number`, then a hand
   `gh pr merge --match-head-commit <headRefOid>` (a wrong SHA cost a turn on 12-09).
4. **A PR title's ticket id resolves from `origin/main`.** #724 and #725 failed their commits check (two gates)
   because T1480's file was on main but not on their branch.
5. **One command for a fresh worktree:** `scripts/worktree-setup.sh` exists (links, pnpm install, hooks) but is
   easy to miss and links no debug keystore; it becomes `make setup` and also makes the worktree. A fresh worktree's first commit fails on the commitlint hook without it.
   `requirements.txt` must name every tool's package: the 0.12.0 Play precheck failed on `google.auth` (pinned in
   `constraints.txt`, no longer pulled in; installed by hand 2026-12-09). The Play precheck passes a worktree with no
   `android/app/debug.keystore`; the build then stops 3 min in (12-09). `make setup` links it; the precheck checks it.
6. **The release catches missing inputs in preflight:** `hydat_daily` (and every other stage-7 input) is checked at
   stage 1. The site's own refusals (SEO duplicate titles) run in the follows stage. A rerun resumes at the stage
   that stopped, not at preflight. `site-all.sh`'s smoke read the old `/site-release.json` right after the upload (12-09 18:46;
   the live file was right a minute later): it waits for the new file before it judges.
7. **Short summaries instead of long logs.** A release log ran to 555 KB (release-3). Each stage writes one summary
   line to a small file the chat reads; the full log is for a failure only.
8. **The docs budgets stop costing a turn per rule.** AGENTS.md sits at 450/450 (W69 needed a reflow); CHANGELOG is
   T1490. Ask the owner: a new rule replaces an old one, or archive old rules to a page.

9. **One front door: `make`.** Today about 160 entry points: 28 in `scripts/`, 24 `deploy/**/*.sh`, 58
   `app/tools/*.mjs`, 52 package.json scripts; the Makefile has 15 targets (setup ... release, prod). The path a person
   follows is a handful of targets: `make setup` (a fresh clone or worktree), `make check` (the one gate, item 0),
   `make pr` (open + gate + merge queue, main or a release branch), `make release-staging` (data, site, smoke, rc),
   `make play-internal`, `make testflight`. Each prints what it did and the next command; each failure names its
   fix. Everything else stays callable, but a person never needs it. One page, `docs/SHIPPING.md`, under 60 lines,
   is that path. Prod stays the owner's (A7), behind its own target.

10. **Batches, not one PR per ticket?** (owner 2026-12-09: "reassessing whether singe ticket prs make any sense?
   Maybe we should have bigger group branches that get merged together to avoid too much or churn"). Measured: 186
   PRs merged 12-03 to 12-09 (about 27 a day), 102 of them docs-only, 53 under 50 changed lines, median 114. Each
   code PR pays a push hook, a gate (~11 min) and CI. The audit weighs this against industry practice (small PRs on a
   trunk are the norm, but with fast CI; batching trades review size for fewer gates) and proposes a rule: e.g. one
   branch per batch or lane of related tickets, docs and ticket edits ride the code PR or a daily docs PR, and the
   ticket-id-per-commit (not per PR title) keeps tickets traceable. T1411's 12-07 "one PR per batch" is the start.

Each item ships on its own, with its gate; item 0's table first, then items 1, 2 and 9.

## Progress (coordinator), waves 1-2

- 2026-12-10, wave 1 merged: #741 two gates side by side (969 s, 1044 s, both PASS); #744 pipeline shards by time
  (spread 46 % → 11 %, slowest Tests step 340 → 209 s); #742 step 0 baseline (baseline.md); #743 step 2 part 1 (PR CI
  −15 %, 9.1 min; target −40 % missed: runner queueing and unbalanced vitest legs); #737 front door; #740 per-unit
  line budgets (README cap 130); #738 phone-shot; #745 dropped-click flakes (10/224 → 0/168); #746 RPC-timeout
  rerun tool; #747 lane B notes. #739 claim refs in the queue.
- Merge queue: wait 0 → 1 min (ruleset 14082789; groups max 5 / min 1). Only required check: `ci ok` (#750).
  Build concurrency 5 → 2: the owner said yes on 2026-12-21 ("okay change if you think it is better"). Why: 62 groups
  for 26 merges on 12-19. Set by the owner the same evening, read back as 2 (the cloud cannot edit a ruleset: 403).
- 2026-12-10, wave 2 merged: #739 claim refs; #749 shard times; #750 `ci ok`; #751 preflight inputs + G2 tags; #752
  vitest slow tier; #754 quarantine; #755 #757 #759 #761 flakes; #756 rerun tool on CI; #758 frozen review fixtures;
  #760 release resume, follows on the candidate; #762 pins, SEO before upload, changelog archive, rollback-data; #763
  release tests off the live fixtures. Lanes C, D done. Then #753 vitest legs by time + slow tier, #764 #765-#768.
- `ledger.mjs --claim-ref` / `--note` failed on every Mac with hooks on (pre-push refused the claim commit's message,
  told as "already claimed"): they push `--no-verify`; any other push failure prints as itself.
- Red-then-green by tree (gate-log.jsonl, 12-10 05:12-18:44): full gate 16.7 % (5/30), pre-push 12.5 % (6/48); CI
  0.15 % (1/689 runs re-run to green, 12-08..12-10). Step 3 (spec-ci-authority.md) waits on the owner's answer.
- Step 2 proof, first look after #753: PR CI wall 6.4 min (#765, n=1; baseline 10.7, target 6.4); fast vitest legs
  198-343 s in 2 runs. Times re-measured from 4 runs (1095 files, 2032 s); pipeline-ci's apt/curl retry 3 (the
  tippecanoe install failed #764's shard 4). The median is owed over the next 10 code PRs.
- Wave 3 = plan.md § 4 steps 7-10 (owner 12-10: "yes plan § 4 steps 7-10 ... make our ci/cd fast robust concise and
  not a limitng factor for our dev"). Lanes G (7), H (8), I (9) at once; step 10 after 7 and 9 (every workflow).

