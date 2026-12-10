# T1041 — the measurements, the transfer checklist, the follow-ups and the one-file-per-row design (moved verbatim from the ticket, T1493 budgets)

## Measured (this Mac, 18 cores; GitHub's runners are slower)
- **Hook time**, the same change (one comment in `core/src/tabSources.ts` + one in `display/decided.py`, `--changed
  --no-tier`). Quiet machine, before: **200 s** (11 steps one after another, tree scanners only). Busy machine (other
  lanes' heavy jobs), back to back: before **311 s**, after **279 s** — with the related tests in: `vitest related`
  ran ~550 app test files (173 s) and the pipeline lane added decided.py's 5 importers; the two lanes are what pays for
  it. Still over the ~2 min asked whenever a core file changes (its import graph is the whole suite); a change outside
  core is far smaller. The hook's own limit is git's push connection (~10 min died, 2026-11-22).
- **#63's red head (756e75240), live**: `vitest related` over that push's paths (65 app code files) failed exactly CI's
  two tests, `WaterScreen.tidal.test.tsx` and `WaterScreen.outside.test.tsx` ("regsSourcesOf: the rule index has no
  byKey"), 175 s. The old hook ran only the tree scanners there (passed).
- Mutation report locally: Python, 259f3550e (decided.py + passage_boxes.py, 20 changed lines): 16 mutants, 15
  killed, 1 survived, **67 s**. TypeScript, d27c09e24 (classBadge.ts, words.ts, RegsHeader.tsx, 31 lines): 33
  mutants, 23 killed, 10 survived, **58 s**. CI's time: the PR's own run (below).

## Transfer checklist (the move: after 0.9.0, owner's click)
What names the owner or the repo, or depends on the personal account:
- **Code** (the slug flip, one follow-up commit after the move): `app/packages/core/src/repo.ts` `REPO` (licence links
  `menu/licences.ts` -> `REPO_BLOB`; the worker's workflow starts `workers/feeds/src/dispatch.ts`),
  `scripts/ci_paths.py` `REPO` (`ci_paths.py repo`: `deploy/staging/upload.sh`, `scripts/start-workflow.sh`),
  their tests `app/packages/core/src/menu/legal.test.ts`, `app/workers/feeds/test/dispatch.test.ts`. Stay as they are
  (history): `app/tools/check-commits.test.ts` and `app/tools/commits-contract.json` quote old merge subjects
  ("Merge pull request #12 from HorvathDawson/…"), `app/tools/maplibre-android/archive-t420/` (the former upstream README)
  (a fork branch on the personal account). Docs: `docs/runbooks/fresh-machine.md` (the clone URL),
  `T162` (a mention).
- **The feeds worker's GitHub token**: `GITHUB_DISPATCH_TOKEN`, a Cloudflare secret on BOTH feeds workers,
  `bc-fishing-feeds-staging` (`app/workers/feeds/wrangler.toml`) and `bc-fishing-feeds` (production,
  `wrangler.prod.toml`). It is a fine-grained PAT whose resource owner is the personal account: a token reaches only
  its resource owner's repos, so after the move it no longer reaches this repo (HYDAT and run-timing starts stop:
  the worker reports the dispatch failure). Re-issue: GitHub -> Settings -> Developer settings -> Fine-grained tokens
  -> new, resource owner = the organisation (if the org requires approval, approve it: an owner's own request is
  approved automatically), only this repository, Actions: read and write; then
  `npx --prefix app wrangler secret put GITHUB_DISPATCH_TOKEN -c app/workers/feeds/wrangler.toml` and the same with
  `-c app/workers/feeds/wrangler.prod.toml` (production: the owner's); revoke the old token. `runbooks/secrets.md`.
- **Actions secrets** (4, repository level): CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY. GitHub's transfer page: secrets "remain associated after the transfer". Check after. No Actions
  variables, no environments, no deploy keys, no webhooks, no GitHub Pages site (checked with `gh api` 2026-11-23).
- **Rulesets** (3, all `source_type: Repository`: "main trunk (T995)" 14082789, "release branches (T995)", "old dev
  branch read-only until the prod feeds worker dispatches on main (T995)"): repository rulesets live on the repo;
  GitHub's transfer page names protected branches only for PRIVATE repos moving to a free plan (this one is public).
  Expected to move; check with `gh api repos/<org>/BC-freshwater-fishing-regulations/rulesets` after.
- **Redirects**: GitHub redirects the old web and git URLs ("All links to the previous repository location are
  automatically redirected"), so shipped apps' licence links and the owner's remotes keep working, until someone makes
  a new repo at the old name. Update the remote anyway (`git remote set-url origin git@github.com-personal:<org>/…`).
- **Cloudflare / Pages / Play**: the sites are Cloudflare workers deployed from this machine (no GitHub link); R2 is
  reached with the secrets above; Google Play takes uploads from `deploy/staging/play-upload.py` (a service account,
  not GitHub). Nothing there names the repo.
- **gh CLI**: reads the repo from the git remote; nothing else to change.

## Post-0.9.0 follow-up (after the owner moves it)
1. The slug flip: `REPO` in `core/src/repo.ts` and `scripts/ci_paths.py`, `legal.test.ts`, `dispatch.test.ts`,
   `runbooks/fresh-machine.md`; one commit.
2. The merge queue: add a `merge_queue` rule to the "main trunk (T995)" ruleset (merge method: merge commit, the
   four required checks unchanged); lanes then `gh pr merge --merge --auto` into the queue instead of merging main
   into each stacked PR. A ruleset change is the owner's (or his OK).
3. The worker token re-issued (owner, above) and a HYDAT dispatch checked on staging.

- **Mutation jobs on GitHub's runners** (this PR, run 45292340840): python 79 s, typescript 126 s end to end, almost
  all of it setup (checkout, pnpm install, venv, Stryker install): the PR's first diff had no pipeline/ or app source
  line to mutate, so each said so. The mutating runs are measured locally (above); the push after scripts/*.py joined
  the Python part mutates this PR's own scripts: run 45297808690, python **16 min** (the 900 s budget + setup;
  typescript 102 s, nothing to mutate). That run showed three faults, fixed in de8268ac1 and the commit after it:
  one 190-line file took the whole budget (now each file an equal share, smaller changes first); after the stop
  mutmut's results could not be read (now SIGINT first, as Ctrl-C: it keeps what it finished); and mutants a stopped
  run never reached were counted as killed (now `--untested-policy skipped`: "untested", and timeouts are counted).
  Locally after the fixes, the same diff with `--budget 300`: 328 s, killed 20, survived 22, timeout 1, untested 675.
  The report also restores a mutated file from the bytes read before the run, never `git checkout` (which threw
  away an uncommitted local edit once).

## Not done / not verified
- A mutating run of the TypeScript part on GitHub's runners (Stryker's sandbox-free `inPlace` run there).
- The keepalive setting on the owner's clone (his).

## One file per ledger row and per owner item (0.9.1, roadmap row 2; branch `chore/T1041-one-file-per-row`)

Owner 2026-11-24: "One file per ledger row and per old owner to-do item, with README/old owner to-do built from them." Why: on
2026-11-23/24 a dozen lanes each edited the same three files (the ledger table in `tickets/README.md`, `tickets/DONE.md`,
the 3,500-line the old owner to-do page); nearly every PR hit a merge conflict there and had to merge main and re-run its checks.

### Design (decided before the migration)
1. **A ledger row lives in its ticket file**, as a one-row table right under the Status paragraph: the old table's
   header line, its `|---|` line, and the row, byte for byte as it stood in README.md / DONE.md. No second file per
   ticket: the row and the Status line are closed together (T437), so one file keeps that in one diff; the table form
   reads as the ledger always did and needs no new parser (the same cell split). Every one of the 983 rows had a ticket
   file (the guard already required it): no file had to be made.
2. **An owner item is one file** in `the old owner to-do folder (deleted 2026-11-25, T1081)`: line 1 `order: <number>` (higher = nearer the top; a
   tie goes by file name, so two PRs that both add a top item still never conflict), a blank line, then the item. An
   item is one `## ` section of the old page, word for word (its pictures and references are in its text);
   `_head.md` holds the page's head. The done state stays where it is kept today, on the Owner To-Do page (collection
   `todos`); the file keeps the history text, as the page did. Bullet-level items were measured and not used: of the 74
   sections, 50 are bullets only (with their continuation lines), 1 is bullets with blank lines between, 23 hold prose,
   numbered lists, tables or `###` sub-sections (one of them 1,411 lines) that do not split into items without
   rewording. A section is what one lane
   or one answer round writes, so per-section files remove the conflict seen (every lane adding a section at the top).
3. **The views are built, never committed** (option a): `node app/tools/ledger.mjs` writes
   `docs/views/LEDGER.md` (rows not DONE / DROPPED), `views/DONE.md` (DONE / DROPPED) and `views/OWNER.md`,
   git-ignored; `.githooks/post-checkout` and `post-merge` rebuild them. A committed view conflicts on every merge, and
   a merge driver needs per-clone config that GitHub's merge button does not have. The view a row lands in follows its
   status keyword: T540's "DONE.md holds only DONE / DROPPED" holds by construction, and a row never moves by hand.
   `tickets/README.md` keeps how the system works and the owner questions; its `## Ledger` section is a pointer.
   the old owner to-do page is a pointer page (how to read and add items).
4. **Every reader works from the new source, no guard loosened.** `check-tickets.mjs` reads each file's row (Status
   keyword agreement, DONE hashes, IN REVIEW / PARTIAL steps, the 240-character cap, the commit-subject rule) and the
   owner items (a step's `owner: see ## Owner` must be in one; the dead-path guard covers the items and the
   pointer page), plus new refusals: a row in its file twice or another ticket's row, a row typed into README.md, a
   `tickets/DONE.md`, a `## ` section in the old owner to-do page, a malformed item file. `ledgerIds` (the commit-scope check,
   commitlint) reads the files. `pipeline reports` already read the ticket files (the row is in them now). docs-ci,
   `scripts/ci_paths.py` (docs area), `before_push.py` (docs tests) and `test_workflow_pins.py` name `ledger.mjs` and
   its test. Each check's test was re-pointed and mutation-checked (below).
5. **The migration is a tool, re-runnable**: `--import` splits the old files of a work tree and refuses to write unless
   the round trip holds; `--resolve` carries an old-style side's edits during a merge; `--merge <ref>` is the one
   command for a new-style branch taking a newer main.

### The round trip (`roundTrip`, checked without the import's own parser)
- Rows: the raw row lines of README.md + DONE.md against the rows of the two built views, as sorted lists (normalised:
  the order, by id, and which table a row sits in: 82 closed rows that sat in README.md are in the DONE view). Every
  ticket file minus its row block is its old text byte for byte.
- Owner to-do: the non-blank lines of the old page against those of the built page, in order (normalised: blank lines,
  one between items, none at an item's end; a whitespace-only line counts as blank).
- Counts on main be4df3d6a (the import commit): 244 rows in README.md + 739 in DONE.md = 983 rows in, 983 ticket files
  with their row out (162 in the LEDGER view, 821 in DONE); 74 owner sections in, 74 item files out (+ `_head.md`);
  3,340 owner non-blank lines in and out; nothing dropped, nothing doubled. `ledger.test.ts` re-runs this on the files
  as they stood at be4df3d6a (from git history), so it keeps proving it after the old files are gone.

### Recipes
- **A branch that still edits README.md / DONE.md / the old owner to-do page the old way** (`release/0.9.0`, any open PR):
  `git merge origin/main`, then `node app/tools/ledger.mjs --resolve` (then `node app/tools/check-tickets.mjs` and
  `git commit`; a new ticket on such a branch gets its number's claim from the carry). The carry is 3-way against the merge base: the branch's changed rows, ticket text, added / edited /
  removed sections and its README text (outside the ledger) land in the files; a clash (both sides changed one row or
  one item differently) is left with markers AND unmerged in git's index, so `git commit` refuses it until settled.
- **This branch, right before it merges** (main moved, and `release/0.9.0` has merged back): one command,
  `node app/tools/ledger.mjs --merge origin/main` (merge, carry, the guard, the merge commit; it stops at the first
  thing left to settle by hand).

### Mutation (each killed by the tests named)
- `ledger.test.ts`, 14 mutants of `ledger.mjs`, all killed: closed-row placement, the strip's blank line, the carry's
  row precedence and text side, the round trip's dropped-row and owner-line reports, duplicate headings, a new top
  item's order, id order, the index marking of a clash, README text, DONE.md removal, a removed item, two row tables.
- `check-tickets.test.ts`, 10 mutants of `check-tickets.mjs`, all killed: the README / DONE.md / the old owner to-do page
  refusals, owner-file problems, a file's row problems, the keyword agreement, the owner-text step, the pointer page's
  dead paths, the cap, the commit-subject rule.

### Review of #114, fixed (e4004679f)
1. **No carried conflict can be committed unseen.** Every conflict `--resolve` finds now names a FILE, written with
   markers where there is text to show, and marked unmerged in git's index (stage 2 / 3 from the two sides, or the file
   as written when only the carry makes it), so `git commit` refuses until it is settled: an item edited on the old side
   and removed on the new (the reviewer's T1047 case), the reverse, a row or text changed while the file is gone on the
   new side (a rename). A ticket the old side removes goes with its claim, no conflict.
2. **No old-side section vanishes.** Items are keyed by heading and by place among same-named ones: a second item
   under a used heading is carried as its own file and is a conflict (the guard also refuses the repeated heading); a
   heading both sides renamed (paired by its neighbours or its text) is a conflict, not two silent copies.
3. **Ticket numbers collide in git** (chosen: a claim file per number). `tickets/ids/Tnnn` holds the ticket file's name;
   `node app/tools/ledger.mjs --claim` writes it for a new ticket (983 written now; `--import` and the carry write them
   too). Two PRs that take one number add the same path with different text: an add/add conflict at merge time, proved
   by a two-branch test (a different number merges cleanly). The guard: every ticket has its claim, every claim names a
   ticket of its number; a carried old-side ticket whose number the new side took is a conflict on the claim.
4. **The pointer pages are exact.** the old owner to-do page must equal `OWNER_PAGE_TEXT` and README's `## Ledger` section
   `LEDGER_POINTER` (a bullet appended the old way fails). The pointer page now says how to read `_head.md`'s pre-T1041
   wording (the head itself is kept word for word). RESTART-091 (the 0.9.1 questions item) and
   `play-production-access/README.md` point at item files.
5. **A stale view says so.** `staleViews` / `--check`; `check-tickets.mjs` prints a warning naming
   `node app/tools/ledger.mjs` (never a failure: CI has no views); post-commit and post-rewrite hooks join
   post-checkout / post-merge; the views' banner, the pointer pages and START-HERE say a view may be stale.
6. **Markers refused, orders unique.** A `<<<<<<<` / `>>>>>>>` line in a ticket, an item or the head fails the guard; an
   old-side top addition takes the next number above the current top, a middle one a midpoint no item holds.
Mutation after the fixes: 25 of `ledger.mjs` (the 14 above, plus the reviewer's two uncovered paths and nine more), all
killed; 14 of `check-tickets.mjs`, all killed. Round trip re-run on today's main (75 sections, 3,372 lines in = out) and
`--merge origin/main` re-checked against a fresh `--import` of main: file for file the same, claims included.

### Not done
- Merging: not before `release/0.9.0` has merged back into main (that chat cherry-picks ledger fixes between the two;
  restructuring main under it mid-release would hurt it). Then the `--merge origin/main` command above, on this branch.
- `the old owner to-do's head file` keeps the old page's head word for word, which still says "this file keeps the
  long text" and "README.md is the ledger": its wording is the owner's page, left for the planning chat.
- The RESTART-091 page's row for this item and the memory notes that name the old owner to-do page are the orchestrator's.
