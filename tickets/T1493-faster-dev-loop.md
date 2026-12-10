# T1493 — A fast, obvious dev and release path a person can follow (first in 0.12.1)

Status: OPEN — first, before 0.12.1 (owner 2026-12-09: "ci/cd first then the data build right after then 0.12.1")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1493 | faster dev loop: one test run per tree, gates that run side by side, fewer manual steps | OPEN | — | plan.md steps 0-13; owner answered Q1-Q10 (plan § 7) |

Source: owner 2026-12-09, verbatim: "Anything else that would be token saving with minimal impact? Ideally make top
of 0.12.1 list making workflow more efficient. Like we should be able to develop much faster right now so many
things make development super slow". T1492 (reviews only when sensitive or large, AGENTS W69) was the first step.

## The goal (owner 2026-12-09)

"All of this should become super streamline and easy so that a human could code and release too. Obvious paths etc
etc". Done means a person with the repo and the README, no agent, can make a change, check it, merge it, ship
staging and put a build on Play internal, each with one obvious command that prints the next one.

## The CI/CD audit chat (owner 2026-12-09)

"the final credits we have tonight will be starting a new chat which will audit out ci/CD to look more more
improvements on that ticket too basically we want to mature our ci/cd stuff. And this new chat will design a plan
with our remaining credits tonight on how we will do that. Make it industry standard." That chat starts after the
0.12.0 ship order (restart page `release-0.12.0.md`), reads this ticket, audits every gate, hook, workflow and
deploy script against industry practice (trunk-based flow, one test run per commit, cached CI, reproducible
builds, release automation, staged rollout), adds its finds here, and writes the plan as `T1493-files/plan.md`
with options for the owner. It changes no code that night.

## The plan (2026-12-09, v2)

`T1493-files/plan.md` (steps 0-12, branching A-D, questions Q1-Q8), `gates.md` (every gate), `guards.md` (two
independent reviews: G1-G19, rules every step honours), `greenfield.md` (the from-nothing design it was checked
against), `folded.md` (19 tickets dropped into this one incl. T1410, 8 in part; owner decisions that still hold),
`audit2.md` (second audit + T1410), `budgets.md` (line budgets, owner 12-09), `estimates.md` (gains per kind of PR), `parallel.md` (many agents at once).
The owner answered all ten questions on 2026-12-09: plan.md § 7.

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

## Progress (coordinator)

- 2026-12-10, wave 1 merged: #741 two gates side by side (969 s, 1044 s, both PASS); #744 pipeline shards by time
  (spread 46 % → 11 %, slowest Tests step 340 → 209 s); #742 step 0 baseline (baseline.md); #743 step 2 part 1 (PR CI
  −15 %, 9.1 min; target −40 % missed: runner queueing and unbalanced vitest legs); #737 front door; #740 per-unit
  line budgets (README cap 130); #738 phone-shot; #745 dropped-click flakes (10/224 → 0/168); #746 RPC-timeout
  rerun tool; #747 lane B notes. #739 claim refs in the queue.
- Merge queue: wait 0 → 1 min (ruleset 14082789; groups max 5 / min 1). Only required check: `ci ok` (#750).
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

## Finds (open)

- heavy.sh admits on memory only; under load average 30-39 the vitest cap falls to 2 workers (one suite 1384 s).
  Admit on CPU/load too; weigh a floor of 4 against step 0's numbers.
- `web-preview.sh` leaves an untracked `data/release` symlink that blocks `before_pr.sh`.
- `pr-shots/` in staging R2 has no 14-day cleanup.
- The release preflight stages and non-required workflows write no gate-log line (lane E / lane A).
- `make pr`, `sync`, `why-red`, `note` are proved only against a fake `gh` / local bare repo, not real GitHub.
- Post-merge regen `--apply` runs only from `make sync`, not from the plain post-merge / post-rewrite hooks.
- Not proved on CI: that the shared mini-chain build is shared across xdist workers.
- CodeQL (#738): `app/tools/testbed/lib/native-crash.mjs:16` builds a RegExp from the app id with only `.` escaped;
  use `includes` (dev tool, fixed input, no real risk).
- Unproved: whether #745's wait fix also covers other dropped-click flakes.

## Owner

- [ ] 2026-12-10 — Step 9 (#772), once it merges: create the GitHub Environment `staging` (deployment tags `v*-rc.*`) holding CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, STAGING_RUN_TOKEN (lane-i.md).
- [ ] 2026-11-25 — Tell the repo-move chat the production worker's check result with the new token (still owed since 15:25), and revoke the old token. (from T1041)
- [ ] 2026-11-25 — The worker token `GITHUB_DISPATCH_TOKEN` expires 2027-11-25 (you: "365 days away is expiry"; your token page says 1 year): re-issue it on the org and put it on both workers before then; the planning chat reminds you two weeks before. (from T1041)
- [ ] 2026-11-23 — Keep the push connection alive: in the main checkout `git config core.sshCommand "ssh -i ~/.ssh/id_ed25519_personal -o ServerAliveInterval=15 -o ServerAliveCountMax=8"` (or `ServerAliveInterval 15` under `Host github.com-personal` in ~/.ssh/config). (from T1041)
- [ ] 2026-12-03 — Pick a shape after the exploration. (from T1388)
- [ ] 2026-11-25 — Create the agents' GitHub identity and the scoped tokens when the steps are handed to you; turn Dependabot security updates and CodeQL back on (repo and org switches). Default until then: nothing changes and production stays behind CONFIRM_PROD. (from T1160)
