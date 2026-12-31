# T1493 — A fast, obvious dev and release path a person can follow (first in 0.12.1)

Status: OPEN — what is left, website-only deploys among it, comes once 1.1.0 is live and one staging website deploy from GitHub has worked

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1493 | faster dev loop: one test run per tree, gates that run side by side, fewer manual steps | OPEN | — | plan.md steps 0-13; step 14 (data build round 2) done as T1530 (#845); owner answered Q1-Q10 (plan § 7); plus T1131, T1159, T1165, T1171, T1387 (merged, T1599) |

Release: next release
Affects: repo only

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
- staging-deploy gate-log: #1023 (653160957a041c340f6e6b736f94b37aeafed0be). Gate-log lines for store-shots, feeds-hydat and feeds-runtiming: #1027 (in review). mutation.yml is left without one on purpose: a second job there would add to the 31 jobs per PR (GitHub Free allows 20), and `ci_rows` skips the still-running job, so a step in its own job logs nothing.

- CI and deploy review, 2026-12-21 (a cloud thread; owner: "Can we have a model review the ci/cd and entire deploy
  structure etc? I feel like we could improve a lot on making the cycle development time faster and better."). His answers,
  verbatim: "Copy api token from repo to staging env. Yes cloud can queue if no Mac needed . What is the staging stuff? I think
  do both tho" (both = staging deploys that work, then fewer Python tests on app-only PRs; `spec-staging-tags.md`, top).
  Owed by the owner: a new `CLOUDFLARE_API_TOKEN` in the Environment `staging`, and `main` among its allowed branches.
  Before 1.1.0's rc.1: put this on `release/1.1.0` too, or deploy the rc by hand from main (the tag runs its own commit's workflow).
- Website-only releases (T1165's part), owner 2026-12-21: picked "Website-only changes" on the card; built after 1.1.0 ships,
  with his tap on each live deploy. The plan: `T1493-files/spec-web-release.md`.
- Mutation report, owner 2026-12-23 on the findings page (q-ci-1, "When should this report run?"), verbatim pick: "Yes, only
  for sensitive changes". It ran 163 times on December 22 by 2 PM, about 5 minutes each. Now only the label `mutation report`
  on a pull request runs it, once each time the label is added (AGENTS W69).

- Release candidates, owner 2026-12-31: "we should make the releases faster if possible?", and his pick on the card: "Keep all
  tests, run steps side by side". rc.4 took 5 h 10 min on its last evening, 79 of them an Android gate on the wrong phone. `make rc`
  now runs the gate, the Play build and the TestFlight build at once (no upload before the gate's PASS), one fast-fail for both
  builds, a clean test-phone environment, and waits for GitHub's site deploy instead of building the site again. Owed: the first
  real run on the Mac, its times written here.

## Finds (open)

- The staging gate-log checkout had no `ref:`, so a `workflow_dispatch` run logged the dispatching branch's tree, sha and branch instead of the rc tag's. Measurement only. Fix in #1027 (in review): `ref: needs.tag.outputs.sha || github.sha`, and `gate_log.py` reads `GATE_SHA` / `GATE_REF`.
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

## Merged in 2026-12-15 (T1599): T1131 — The store pictures are made by a GitHub workflow started by hand
From tickets/T1131-store-pictures-made-by-a-hand-started-workflow.md (full text in the archive after the next archive pass).
1. Store pictures made by a hand-started GitHub workflow (owner 2026-11-25: "yes", "can be part of new repo transfer", and "it should use the android or webapp images to generate apple aspect ratio images too"). A `workflow_dispatch` workflow, never on a schedule or PRs: builds the store-shots web export (`EXPO_PUBLIC_STORE_SHOTS=1`), runs `node app/tools/store-shots.mjs --theme light` for all targets, opens a PR with the changed pictures; inputs `scenes` and `only`.
2. First proof: the map frames render on a Linux runner (headless Chrome, software GL) and the tool's checks pass (20 km scale, out-of-coverage band, watershed name). Expect a small change in every picture; the owner looks at the first set. Standard runners, least permissions, no store keys. The runbook's reshoot step names the workflow; the local command stays the fallback. The size check is the push list's, Apple's 1206 x 2622 included.
3. Left from a retired restart page: the `open_pr` test (after the org switch "Allow workflows to open PRs"); a run from a non-main branch carries that branch's commits; a rerun collides on artifact and branch name.
4. From T1113: the salmon scene `19-regs-salmon` depends on one water's live DFO notices and fails out of season. Run scenes against a pinned state (frozen feed fixture and set date), check every other scene for a tie to live data or today's date, keep the failure that names the scene. Acceptance: renders on any date from a fresh checkout. Size S-M.

## Merged in 2026-12-15 (T1599): T1159 — Before the cut: one owner pack (every look, wording and call, with pictures) and a gate; after the cut only stop-ship questions
From tickets/T1159-pre-cut-owner-pack-and-release-night-rules.md (full text in the archive after the next archive pass).
1. The runbook page "Before the cut / Release night": what must be in hand before `release --cut`; the stop-ship definition (a wrong rule shown, a crash, a store rejection); after the cut a find goes to the next patch unless stop-ship, and a change he asks for after the cut is shown with its cost in hours first. Owner 2026-11-25: "questions uo to midnight is okay then batch them after (unless urgent)".
2. The owner pack: one page per release, built before the cut from the open `## Owner` lines of the release's tickets, defaults and pictures inline (a published private page), the What's-new words and store answers; one sitting.
3. The gate (small release tooling): `release --cut` lists every ticket in the release with an open owner line and refuses until empty (an escape flag that records a reason). One prepared production sitting; an early "late-finder" audit before each cut; release day only the release and planning chats run.
Acceptance: the next cut has the pack answered beforehand; the count of owner questions after the cut and the hours from cut to production are recorded and compared with 0.10.0. Size S-M.

## Merged in 2026-12-15 (T1599): T1165 — Delivery strategy: data, web and native trains; web first behind build-time flags; a data contract that never strands a phone
From tickets/T1165-delivery-strategy-three-trains-web-first.md (full text in the archive after the next archive pass).
1. Delivery strategy (owner 2026-11-25: web first behind build-time flags, a data contract that never strands a phone, "either way speed it up"). The CI part (web-only release path, build-time flags, the data-floor check in CI) is already in this ticket via folded.md. Still open: roadmap order and speed-release scope; old readers kept since the floor; measure native churn for two weeks before any over-the-air update.
2. Acceptance: a web-only change reaches production without a phone build; a data release that would strand the floor app version is refused by a check (mutation).
3. From T993: the owner picks or drops the eight simplification ideas at the end of `docs/runbooks/release-gates-explained.md` and reads and tries `docs/runbooks/release-by-hand.md`; plan 6 (tests never read machine state), plan 17 (run timing off the release path, monthly `feeds-runtiming.yml`), plan 7 (versioned pre-push hook), plan 4 real-data rehearsal not run.
4. From T1067: on main a format change fails `app_reads --check` for the old app version with no clean way out (a recorded, reviewed step); `LIC_KEYS` in `answers_diff` lacks `alt`, `displaced_by`, `displaced`, `also_printed`; `answers_diff` treats a licence `when` change as wording only; "N waters changed" has no thousands separator and counts against one predecessor only.
5. From T995: after the 0.9.0 production feeds worker redeploys from `main`, delete `redesign/stream-sections` and `cache/maplibre/fslean-m2`; actionlint not run; which branch a data-only release after the merge-back runs from.

## Merged in 2026-12-15 (T1599): T1171 — Data build: close four holes where a stale result passes as fresh, then content keys and a hashed store so side builds take minutes
From tickets/T1171-data-build-cache-holes-then-content-keys.md (full text in the archive after the next archive pass).
1. Data build: close four holes where a stale result passes as fresh (first, correctness): stage keys hold only `.py` files (a `schema.sql`-only change leaves deliver "up to date", `pipeline/deliver/bundle/build.py:39-40`); the tiles and clim keys omit installed packages and the tippecanoe version; the atlas records curated inputs but no code; the release manifest's `changed_waters` depends on the previous release. Each gets a mutation test.
2. Content keys and a content-addressed store on the Mac (APFS clones, 20 GB cap, pruned) so a side run or a branch switch drops from 24-34 min to about 1-5; split the tiles stage so deliver waits 7.4 min, not 18.2; a `--no-cache` verify run once per release night; an app-only release says "data unchanged" and proves it.
3. Sub-tickets with their own LEFT lines (read them in tickets/T1171-data-build-cache-holes-then-content-keys.md, or the archive): T1224 unowned module bytes in `code_key`; T1183 a reused tile version folder keeps old map assets; T1184 `atlas.inputs --backfill` git proof; T1185 probed code files in no stage key; T1186 a recorder miss throws the run away; T1231 the stale-output guard as a data-tier test; T606 item 3 (held); T1336 `bc_boundary.geojson` and the synopsis PDF missing from stage keys, `admin_targets` read by nothing.

## Merged in 2026-12-15 (T1599): T1387 — All the app's secrets in one cloud store, so a new Mac or a restart is one step
From tickets/T1387-secrets-in-one-cloud-store.md (full text in the archive after the next archive pass).
1. All the app's secrets in one cloud store (owner 2026-12-03: "couldnt we move secrets to a cloud location for future restarts to be easier etc later?"). The new-Mac / restart one-step part is in this ticket via folded.md; the store choice stays open.
2. Choose the store with the owner (a password manager with a CLI such as 1Password or Bitwarden, readable by GitHub Actions; or GitHub secrets alone, which a Mac cannot read back): cost, who can read it, what happens if it is down on a build day. One command fills `~/.canifishthis/` on a fresh Mac (in `fresh-machine.md`); GitHub Actions reads the same names; no secret in git, a log, a ticket or a report. Size M; the owner picks the store and moves the values in.

## Owner

- [ ] 2026-12-21 — Website-only releases, before step 4: create a Cloudflare token for the production site Worker only and add it to the new GitHub Environment (Claude gives the steps then); agree the words of A7's new line. (`T1493-files/spec-web-release.md`)
- [ ] 2026-11-25 — Tell the repo-move chat the production worker's check result with the new token (still owed since 15:25), and revoke the old token. (from T1041)
- [ ] 2026-11-25 — The worker token `GITHUB_DISPATCH_TOKEN` expires 2027-11-25 (you: "365 days away is expiry"; your token page says 1 year): re-issue it on the org and put it on both workers before then; the planning chat reminds you two weeks before. (from T1041)
- [ ] 2026-11-23 — Keep the push connection alive: in the main checkout `git config core.sshCommand "ssh -i ~/.ssh/id_ed25519_personal -o ServerAliveInterval=15 -o ServerAliveCountMax=8"` (or `ServerAliveInterval 15` under `Host github.com-personal` in ~/.ssh/config). (from T1041)
- [ ] 2026-12-03 — Pick a shape after the exploration. (from T1388)
- [ ] 2026-11-25 — Create the agents' GitHub identity and the scoped tokens when the steps are handed to you; turn Dependabot security updates and CodeQL back on (repo and org switches). Default until then: nothing changes and production stays behind CONFIRM_PROD. (from T1160)
- [ ] 2026-11-21 — Pick or drop the eight simplification ideas at the end of `docs/runbooks/release-gates-explained.md`. (from T993)
