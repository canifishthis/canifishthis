# T1493 — A fast, obvious dev and release path a person can follow (first in 0.12.1)

Status: OPEN — first, before 0.12.1 (owner 2026-12-09: "ci/cd first then the data build right after then 0.12.1")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1493 | faster dev loop: one test run per tree, gates that run side by side, fewer manual steps | OPEN | — | plan.md steps 0-13; step 14 (data build round 2) done as T1530 (#845); owner answered Q1-Q10 (plan § 7) |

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

## Progress (coordinator)

- Waves 1-2 (12-10, #737-#768) and the first measurements and asks 0-10: `T1493-files/asks.md`.
- Wave 3 (plan steps 7-10) merged 12-10: #769 #770 (step 3, CI decides) #771 #772 (step 9, staging deploys from
  rc tags) #773 (step 7) #774 (step 8 part 1, one build counter, `make rc`) #775 #776 (step 10, supply chain) #777
  #778 #779 #780 #782 #783 #784 (feeds/staging Environments hold the keys; repo-level CF/R2 keys deleted after
  feeds-hydat passed on run 48655243490; only MAPBOX_PUBLIC_TOKEN stays at repo level).
- Step 8 rest (owner 12-10: "why not in about instead?", then "C extra rows on test builds"): About's Versions table
  shows Version, Build, Test version, Code, Data release, Came with data on dev/staging builds; production unchanged
  (lane M, lane-m.md).
- Step 2 proof, interim 12-10 (gate_report's method, PRs merged after #771): code PRs n=5 (#776 #778 #779 #780 #783)
  median 7.0 min, p90 13.0; baseline 10.7, target ≤ 6.4. Owed: n≈10.
- Step 6 proof waits for the next staging release (0.12.1, after T1410): a staging release now would mean a 0.12.0
  data release from release/0.12.0 (222 commits behind main) only for the proof.
- Small finds batch: lane N (lane-n.md).
- 12-10 late: #787 (lane N small finds) #788 (lane O: jobs per PR head 35 → 31; still above GitHub Free's 20)
  merged; #789 (lane P, lane-p.md: `make pr-build PR=<n>` to Play internal + TestFlight internal, `x.y.z-prN.k`,
  App Store Connect's highest as the iOS floor) in the merge queue after a second review.
- Owner 12-10 on step 8's rest: "What to test" from commits goes to the INTERNAL tracks only (TestFlight internal,
  Play internal; Play's notes go back to the changelog bullets before a promote to Closed). The private R2 copies of
  each rc: "later make sure to ticket it. for later" → T1521 (POSTPONED).

- Owner 12-11: step 13 (data build, T1410) and 0.12.1's UI (T1494-T1498) start now, side by side, in separate chats:
  "both could start now but in different chats. ui can just focus on getting all proposals needed first then in a big sweep it can implement them then we can do a test internal release for me to look at with the new sped up release for internal? that way it will test that too for testing."
- Owner 12-10: "i dont want github paid": no GitHub Team; step 2's runner queueing is cut by fewer, longer shards.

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

- [ ] 2026-11-25 — Tell the repo-move chat the production worker's check result with the new token (still owed since 15:25), and revoke the old token. (from T1041)
- [ ] 2026-11-25 — The worker token `GITHUB_DISPATCH_TOKEN` expires 2027-11-25 (you: "365 days away is expiry"; your token page says 1 year): re-issue it on the org and put it on both workers before then; the planning chat reminds you two weeks before. (from T1041)
- [ ] 2026-11-23 — Keep the push connection alive: in the main checkout `git config core.sshCommand "ssh -i ~/.ssh/id_ed25519_personal -o ServerAliveInterval=15 -o ServerAliveCountMax=8"` (or `ServerAliveInterval 15` under `Host github.com-personal` in ~/.ssh/config). (from T1041)
- [ ] 2026-12-03 — Pick a shape after the exploration. (from T1388)
- [ ] 2026-11-25 — Create the agents' GitHub identity and the scoped tokens when the steps are handed to you; turn Dependabot security updates and CodeQL back on (repo and org switches). Default until then: nothing changes and production stays behind CONFIRM_PROD. (from T1160)
