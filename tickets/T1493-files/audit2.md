# T1493 — Second audit: test speed, the Mac, ticket overhead, feeds worker, prod signals (2026-12-09)

Read-only Sonnet audit of the five areas plan v2 had not covered, plus T1410 folded in. Each finding is a note on a
plan step. Evidence at 2026-12-09.

## Test speed (steps 0, 1, 2)

- pipeline-ci tests, run 48465769279: shards 217 / 400 / 217 / 279 s; shard 2 sets the wall. Balancing alone takes it to ~260 s.
- Slowest (`--durations`): test_dfo_vectors committed-vectors 79 s (+18.8, 9.3); test_curation_review_writes 34 s;
  test_mini_release setup 28.8 s (+ water_digests 15.6 on the same build); test_review_marks 28.3 + 12.9 (whole real
  corpus); test_dfo_live 14 tests ≈100 s; bathymetry_t1188 3 × ~15 s; data_path_gate 14.4 + 13.2; trout_check setup 16.
- gate-history: 128 full runs, mean 674 s, 38 FAIL, the app suite most of them. vitest per-test timing is recorded nowhere.
- **Step 0:** store pytest `--durations` and vitest's JSON reporter per shard in the JSONL line; shards split by measured time.
- **Step 2:** first timing PR: session fixtures for the mini release and the DFO vectors, a hash compare for the
  committed vectors, whole-corpus review_marks tests marked `slow`. Proof: shard spread <15 %, tests wall ≤270 s (target ~200).
- **Step 1:** a test over 60 s outside the slow tier fails the build.

## The Mac (step 5, step 0)

- 21 worktrees; each full one carries ~50-65 GB (its own data/ copy; data/ is 59 GB). Disk 926 GB, 83 % used, 155 GB free.
- **$TMPDIR holds 117 GB in 107,451 entries** (`scoped_dir*`, UUID dirs: test leftovers): the 11-15 incident, smaller.
- 3 AVDs, 18 GB. heavy.sh: 3 lanes, memory and disk guards (refuse <20 GB, kill <3 GB); nothing warns at 83 %.
- **Step 5:** `make clean` (and `make setup`) prunes merged worktrees and $TMPDIR entries >24 h old matching
  `scoped_dir*`, `before-pr.*`, `release-open-*`, `pytest-of-*`; worktrees share data/ by link (source only); a cap of
  20; `make doctor` (disk, $TMPDIR, worktrees, memory) printed at the start of `make rc` / `make prod`.
- **Step 0:** free disk and $TMPDIR size in each JSONL line, so a leak shows per gate.

## Ticket and docs overhead (steps 2, 5; branching Q1)

- 184 PRs merged 12-03..12-09; 94 (51 %) only tickets/docs/markdown: 69 "docs" (filing, status, intake, exports,
  notes), 13 restart pages, 4 closes, 4 tester feedback. Each is its own PR, queue run and gate.
- They are separate because of claim races (T1402) and the rule that restart pages and intake are pushed at once.
- **Step 5:** `ledger.mjs --claim` becomes an atomic ref push (`claim/T1494`; a race fails fast), `--next` reads the
  refs, the ids/ file rides the ticket's own PR; `make note` writes restart pages to a `notes` branch, not main.
- **Step 2:** docs-only PRs auto-merge on `ci ok` with no extra gate. Target: 94 → <30 docs PRs a week; traceability
  kept by the claim ref, the ticket file and the commit scope (W48).

## Feeds worker (steps 2, 6, 9, 10, 11)

- Crons in the worker start feeds-hydat / feeds-runtiming by the dispatch API (no GitHub schedules, as ruled).
- Deploy is `deploy/staging/feeds.sh` by hand: re-runs vitest, checks secrets, deploys, triggers every feed job. No
  scripted rollback (`wrangler rollback` unused), no deploy-time smoke beyond the job runs; the dispatch token's
  scope and expiry are undocumented; heavy parity tests share the CI job.
- **Step 9:** `deploy-staging-feeds` on the rc tag in `environment: staging`, same smoke as feeds.sh (`/status` + one `/run/*`).
- **Step 6/11:** prod deploy records the previous Worker version; `make rollback-feeds` runs `wrangler rollback <id>`; rehearsed on staging.
- **Step 10:** dispatch token and R2 keys under Environments, with an expiry reminder. **Step 2:** feeds.sh skips its
  vitest when `feeds worker ok` passed the tree.

## Production signals (steps 4, 8, 11)

- The app already reports crashes to our own worker: `POST /crash` (crash/2: build, platform, data release, scrubbed
  stack, random install id) → R2 per error kind, 90-day delete, `GET /crashes`, a digest email on a new defect kind.
  Self-hosted, no third party. No Sentry/Crashlytics anywhere.
- Gaps: no denominator (no launches per version), so no crash rate; ANRs and native crashes (Mapbox, JNI) never reach
  the JS reporter; nothing compares a release with the last one.
- **Step 8:** one anonymous `launch/1` ping a day per install, the crash/2 privacy model (version only, 90-day delete).
- **Step 11:** halt signal = new defect kinds first seen on the new version in its first 24 h, or crashes per 100
  active installs above the last release's; `make rollout-check` prints it; Play vitals (ANRs, native) read by the
  owner and recorded in the release note. Halt = do not widen; roll forward.
- **Step 4:** the phone-shot scenario fails on a native crash in logcat.

## Data build speed (T1410, folded: after CI/CD, before 0.12.1; planned when we get there)

- Owner 12-09: "ci/cd first then the data build right after then 0.12.1"; "it will plan itself when we get there".
- T1410 open: a read-only design page (which deliver steps take time and what code each reads: deliver keys on ~270
  code files today, a dry-run rebuilt deliver for 35 min on "inputs changed: code"); whether curated splits (~475 s),
  braid loops (~400 s) and length caps (~280 s) can run per region in a pool; whether load fids and blk-chains can
  reuse pickles keyed on input hashes; the owner picks; each built beside the live atlas (AGENTS 17), proved
  byte-identical by build_parity.py. Baseline: full build 91-108 min (atlas 43-47, tiles 23-35, deliver 22), one process.
- Owner (12-04): "File both, do easy now" (the easy wins were T1409); no pick yet.
