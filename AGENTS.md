# Rules for agents working in this repo

Decisions already made and paid for: each rule exists because something broke or was measured. Read this before
changing anything. The code comments, tests and tickets carry the history; this page carries only the rule.

- Maps of what exists now: `pipeline/docs/MAP.md` (the pipeline) and `app/MAP.md` (the app). Fix a map when the code
  moves under it. Deep context for the reach builder: `pipeline/docs/REACH-BUILDER.md`.
- **How the book is read, every owner ruling on interpretation, is `pipeline/docs/RULINGS.md`. It wins over any other
  note**, this page included; the "Reading the regulations" rules below are how those rulings are built and guarded.
- Rule ids are cited from code, tests and tickets: **never renumber or reuse one**. A new rule takes a new id. The
  docs guard (`node app/tools/check-tickets.mjs`) fails on an id used twice.

## What to read, and no more

This page, whole. Then only the page of the work in hand, whole, before the first change there. The one-line rules
below are reminders: **the page is the rule.**

| work on | read |
|---|---|
| `app/` | `docs/rules/app.md` (rules 22-34d) |
| `data/`, `pipeline/`, `tools/curation-review/`, `app/workers/feeds/` | `docs/rules/data-and-places.md` (5-16, 35-43, 65-68) |
| how an answer is made: `pipeline/regs`, `atlas`, `deliver`, `data/curated` | that page and `docs/rules/reading-the-book.md` (45-63) |
| a build, heavy job, full suite, release, bot pull request, or `classify.py` | `docs/rules/builds.md` (17-20a, 39, W70) |
| a default, a look or a reading the owner may have ruled on | `docs/OWNER-RULINGS.md`, then the page it names |

Grep big files, never read them whole: `pipeline/docs/RULINGS.md` is about 300 KB.

---

## ⛔ Absolute

A1. **Never run the LLM parser.** `pipeline/regs/parsing/run_parse.sh`, `python -m pipeline.regs.parsing.dispatch`, or
    anything that spawns `claude -p`: it spends the owner's credits. Hand over the command; the owner runs it. "Run
    it" from the owner means *he* will.
A2. **Back up `data/curated/regulations/synopsis/region-*.json` before writing to them.** They can hold uncommitted
    curation. Copy them to the scratchpad, make the change, then diff to prove only what you meant moved.
A3. **Prefix shell commands with `rtk`** (it passes through when it has no filter). A run that gates a decision (a
    test suite you will report as green) runs unfiltered: `rtk proxy <cmd>`, since rtk once reported a clean suite
    while two tests failed.
A4. **For a broad "where is / how does" question, try `graphify query "<question>"` first.** The graph is a map as old
    as its last `graphify update .`, never evidence: confirm in the source. A known file or symbol is read directly.
A5. **Kill only what you started** (its PID, its port); never `pkill` / `killall` by pattern (one took down the
    owner's tile server). **Heavy jobs go only through `scripts/heavy.sh`** (rule 18). Never `gradlew --stop` without your own registry (every `./gradlew` call is `--no-daemon` or has `-Dorg.gradle.daemon.registry.base`; guarded by `test_gradle_watch.py`, T1097). A browser tool's logs go to the scratchpad, not the checkout (`.playwright-mcp/` is git-ignored, T1079).
A6. **Commit only your own paths: `git commit -- <paths>`.** Several agents share a checkout; `git add -A` or a bare
    `git commit` takes another lane's half-done edits. Never commit store images.
A7. **`CONFIRM_PROD` is typed only by the owner, unless he says so in that chat, that time only, for one named step.**
    No agent sets it otherwise, in any form (`<r-id>` for `pipeline release --prod`, `canifishthis.ca` for the deploy scripts), for anything production: site, data,
    feeds worker, store builds, the Play production track.
A8. **Never touch the owner's review marks** (`data/curated/review/marks.jsonl`): only the review app appends to them.
    Never edit, reorder, regenerate or delete a line. Committing the file as it is, is allowed.

Also binding everywhere: `main` is protected and every change reaches it through a pull request (W47).

---

## Working style

42. **Measure before asserting.** Every number in the docs is reproducible; a measurement beats an "obvious" design.
44. **Report honestly what you did not verify.** An unverified claim is worse than a known gap ("scaffolded, not run").
W45. **Spend the owner's credits on the work, not on a long context.** Every turn re-reads the conversation. Start a
    new chat at a natural break (a release shipped, a lane merged, an unrelated next item), after updating your
    chat's restart page; compact instead when live context is worth keeping (a build or agent still running).
    Delegate wide reads and long loops to agents that report briefly; grep and tail rather than re-read big files.
W71. **A chat runs on Opus; Fable only for what Opus could not solve or the owner names** (owner 2026-12-22, on this
    advice: "Yes update model advice etc."). Give every sub-agent a model: Opus for pipeline, data, rules and tricky app logic;
    Sonnet for UI, docs, mechanical work, most reviews. Write `opus`, never a version: the name follows the newest model.
W46. **The guards stay in. A change that trips one fixes the cause; it never loosens, skips or works around it.**
    - **No silent fallbacks, anywhere:** no `try/catch` that turns an error into an empty answer, no default path,
      no `|| []` over a failed read. A failure is shown AND reported (`reportFailure` in the app, a 503 naming the
      cause in the review backend, a raise naming the file and its command in the pipeline). Deploy scripts never
      `|| true` and always `set -o pipefail`.
    - **Review write-through refuses a shrink of more than 10 rows** (`pipeline/regs/review/apply.py`);
      `--accept-shrink` only for one the owner asked for.
    - **The review app's route table** `tools/curation-review/API.md` is regenerated (`tools/curation-review/api_routes.py
      --write`) in the same commit as a route change.
    - **Fixtures are release-backed.** The release re-cuts them on its candidate (rule 62); when LATEST moved any
      other way, `node app/tools/regs-recut/sync.mjs` re-cuts them all before an app build.
    - **Test anchors:** a test stands on data it builds, a frozen fixture, or the data under test through the one
      helper (app: `liveRelease()` / `namedRelease()` / `sectionNames`; pipeline: `pipeline/tests/under_test.py`).
      No raw section id, `data/…` path, `CURATED` / `GENERATED` or `LATEST` in a test: a section is a stream key +
      start metre. The scanners (`app/tools/check-test-anchors.mjs`, `pipeline/tests/anchors.py`) fail on every
      offender; never reword past one. Pin printed text as text, never a hash.
    - **Feeds worker:** its tests gate every deploy; `REPORT_SALT` is required (no salt is a 503).
    - **Staging upload** (`deploy/staging/upload.sh`) refuses commits not on GitHub. Production is the owner's (A7).
    - **Test bed:** a walk that matters starts from a FRESH install.

## Branches, commits, pull requests

W47. **`main` is the protected trunk; every change reaches it through a pull request. Never push to `main`.** Its name
    is typed once: `scripts/ci_paths.py` `TRUNK` (TypeScript: `app/packages/core/src/repo.ts`).
    - Branch from a fresh `origin/main` (`feat/`, `fix/`, `perf/`, `ci/`, `docs/`, `chore/`, `test/` + ticket id),
      open the PR; PRs land through the merge queue. Merge commits only: tickets cite lane commit hashes, which must survive.
    - Required checks are each workflow's last job (`scripts/ci_paths.py` `REQUIRED`); a skipped area is a pass. A merge group of a tree a PR run already passed re-runs the guards, not the long suites (T1416; `ci_paths.py` `suites`).
    - Hooks live in `.githooks/` (`git config core.hooksPath .githooks` once per clone); the pre-push hook is T0, under 30 s
      (commits, tickets, cheap format checks, secrets scan); CI runs the suites (T1493 step 3). `--no-verify` is an emergency skip only, said in the commit or PR.
      `CI_OUTAGE="<reason>"` (GitHub's CI is down) brings back the old local hook and gate, which need an ssh keepalive (`ServerAliveInterval`) or GitHub drops the push.
    - **Open the PR at once, then `scripts/before_pr.sh --enqueue`** (owner 2026-12-04, T1416; 12-10 T1493): it runs no
      local suite and arms auto-merge at once; the queue merges on a green `ci ok`; never `gh pr merge --auto` by hand;
      disarm before a push.
    - A release is cut (`python -m pipeline release --cut <version>`) to `release/<version>` and ships from there. A fix lands on `main` first, then is cherry-picked onto the release branch, which merges back into `main` by PR.
W48. **Commits follow Conventional Commits, and the app version comes from them.**
    - `<type>(<scope>)!: <subject>`, header at most 100 characters, the scope the ticket id. `feat` (a change
      anglers notice), `fix`, `perf` bump the app; `docs`, `chore`, `ci`, `test`, `refactor`, `build`, `style` do
      not (`app/tools/versioning.json`). `!` marks a change an installed app cannot take without updating. A PR
      title follows the same format and, with its merge-commit suffix ` (#N)`, fits 100: at most 93 characters while PR
      numbers have three digits, 92 from #1000. Checked by `before_pr.sh`, on a push to an open PR, and in CI.
    - `release --cut` computes the bump from the commits since the last `v*` tag and the owner confirms it. Never
      edit app.json's version by hand. A data-only release ships from `release/data-<date>` (`--cut --data-only`).
      Build numbers only go up. 1.0.0 is the owner's call.
W69. **A second agent reviews a change only if it is sensitive or large** (owner 2026-12-09: "only ever needed if it touches sensitive items or if they touch a lot of code"; T1492). Sensitive: it can change what an angler is told (regs, openings, reaches, salmon, gauges, `data/curated/`, release checks), secrets/auth/signing/`REPORT_SALT`, store or privacy answers, guards/CI/deploy/release scripts, user-data deletes.
    Large: over 300 changed lines of non-test, non-generated code, or over 10 code files. Else the self-check (W46) and the gate suffice. One round, briefed with the owner's words and the diff, never the author's conclusions. A sensitive change also gets the mutation report (owner 2026-12-23: "Yes, only for sensitive changes"): add the label `mutation report` to its PR (`gh api repos/canifishthis/canifishthis/issues/<n>/labels -f 'labels[]=mutation report'`), and read the list of changes no test notices. Report only: it never blocks a merge.
W70. **Bot pull requests and scanner alerts:** only the chat that owns the next release handles them, by `docs/rules/builds.md`; none is auto-merged.

## Tickets and docs

W49. **Tickets are the only work list, and `node app/tools/check-tickets.mjs` must pass** (in `pnpm check`,
    fast-fail and docs-ci; it is the ledger guard and the docs guard). Run it after `git add`: it reads tracked files.
    - Limits: an open ticket and any page ≤150 lines; a ticket's pages go in `Tnnn-files/`; Status is a STATUSES word, plus `Release:`/`Affects:` (T1614).
    - A ticket's file and ledger row exist before any commit or PR names its id (claim the number with
      `node app/tools/ledger.mjs --claim`); the ledger views are built, never typed. A DONE row names its commit
      hashes (commit the code first; remap them after a cherry-pick); an open row names what is left and whose step.
    - An owner step is written into its ticket the same turn it comes up or he answers; a decision goes in the
      decisions page by subject; a ruling on how the book is read goes to `pipeline/docs/RULINGS.md`.
    - Each live chat keeps one short restart page, holding no release id or build number (state is the top entry of
      `docs/agents/STATUS.md`). Every path a start, restart or owner page cites must exist.

## Builds and tests (in full: `docs/rules/builds.md`)

17. Never rebuild the live atlas to test a change: build beside it and compare.
18. Test what changed while iterating, whole suites once at the end. Heavy jobs run only through `scripts/heavy.sh`. While a release holds the main checkout, no other chat runs heavy jobs, emulators or hook tests, or edits the repo.
19. Determinism: sorted iteration everywhere, no clocks in output.
20. Bump `pipeline.atlas.reach.cache.POLICY_VERSION`, with a changelog line, when `classify.py` changes an outcome.
20a. Run `scripts/fast-fail.sh` before any long job; a late failure a cheap check could have caught adds that check.
39. The mill (heavy, by hand) and the guards (every push) are separate: no CI step may need `graph.pkl`.

## Data, places and the review app (in full: `docs/rules/data-and-places.md`)

35. Three kinds of data. Authored and reviewed files are only READ by a rebuild; only `data/generated/` is rewritten freely.
36. Read curated paths through `CURATED`, never as a literal.
36a. Curated names, `_about` and READMEs follow the page.
36b. A program changes a curated file only through `pipeline.common.curated_write`; hand edits follow A2.
37. A curated loader RAISES on a missing file, never returns `[]`.
38. Never regenerate a reviewed artifact to check something. A promote that demotes gauges is the owner's call.
40. A value on both sides of Python and TypeScript is generated from Python, never typed twice.
41. Programs write only under `data/generated/`, through `GENERATED`; a reader never creates a directory.
5. `item_id` is durable across a rebuild. `section_id` and `dense_id` are not, and never leave the bundle.
6. Never cache a resolved section list across bundle versions.
8. Key on `(entry_id, rule_id)`, never on `rule_id` alone.
9. `includes_tributaries` has three values: `None` inherits the entry's.
10. The resolver never creates a section; splitting happens upstream, from `cuts.json`.
11. Reaches resolve by route measure on the cut's own blue line, never by a flow walk.
12. The builder reports, the curator decides. Silent widening is a defect, over-closing too. Only the owner accepts an unplaced piece; a `proposed` row is no acceptance.
13. A rule's extents are its own. Never widen a rule that names a place it could not bind.
14. Every rule ends bound, or unresolved with a typed reason.
15. `tributaries_pending` is never complete. Every inflow of a bound lake is its tributary; only a printed exception keeps water out.
16. The review app and the builder share one resolver.
43. No parallelism in the reach builder.
65. A reviewer signs off only on one vintage.
66. The review app writes only marks, and in-season matches by their two routes. Never add a write route.
67. One queue order, one reader of the run; "Commit marks" is a CLI, never a route.
68. A closed area inside a DFO place is a location of its own, bound only when the owner confirmed it.

## The app (in full: `docs/rules/app.md`)

22. `packages/core` has no React and no platform imports; `packages/ui` never imports `react-dom` or `react-native`.
23. Status is rendered by ONE function in `core/`, the same answer on every surface.
24. Hooks are shared; components are not.
25. Logic lives in `core/` or a hook, never in a component.
26. Phone web, desktop and native render the same `packages/ui-native` components.
27. One React version, workspace-wide.
28. Map layers change only in `layers.source.json`, then `pnpm style:build` (runtime layers: only those `runtime-layers.test.ts` lists); colours are tokens by name; no map SDK import.
29. A categorical colour mode colours every member; a continuous one defines `missing`.
29a. The trout and char table is written whole by Python; the app only draws it.
30. Every app dependency has a line in `app/deps.md`.
31. `pnpm check` must pass.
32. A screen never asserts a fact about its data; a figure that is not available renders as NOTHING.
33. Tests assert the whole composed sentence, composed in `core/`.
34. Use the ARIA props; `accessibilityState` is dead.
34a. Web and native code are split by FILE, never by branch.
34b. R8 is on for every Android release build; never lower a floor or add a broad keep rule.
34c. UI work loads the `ui-change` skill; a UI sub-agent runs as the `ui` agent type or is told to load it.
34d. A UI change is proposed before it is built: 2-4 whole options drawn IN THE APP, the owner picks, only the pick ships.

## Reading the regulations (in full: `docs/rules/reading-the-book.md`)

45. The book's species list is closed, and a bull trout IS a Dolly Varden (`DV`).
46. "Trout" is `TROUT_CHAR`; char leaves it only by the line's words or a related char rule.
47. A `;` ends a dating run.
48. A pointer is `see`, never a rule.
49. Half of a river is `side`, not a part and not the whole.
50. A water's own dates override a dated zone rule on the overlap only, and never a closure.
51. "(any size)" drops every size constraint of the region for that fish.
52. A zone release limited to a kind of water displaces its own region's table on that water.
53. Competition lives in one function, `effective_rules`; the export guide and the app change with it.
54. Steelhead regulations come only from the book; the curated list only marks presence. Never put an item or region extent on a base steelhead rule. Never run the list maker to check; a human copies its list to the curated path.
55. A slough is a stream; the water kind is decided ONCE, in the registry.
56. Every derived fact is computed once and READ everywhere else. A promoted atlas is immutable.
57. The competition rulings, as built: read them on the page before touching the reader.
58. The export ships encoded; checks and tests read the decoded model.
59. Boundaries are cut once, at the source. A straddler carries both regions' rules, the stricter per fish.
60. ✱ rows include tributaries; on one competition key a tributary's own row speaks over an inherited one; neither beats a closure.
61. A rule held on some weekdays or hours decides at those moments; a night closure never closes the day.
62. One rebuild command, one release command, no silent skips.
63. A tributary walk never enters the entry's own water. Diff per-rule bindings against live before promoting a split or name change.

## Owner-only steps

64. **A newer HYDAT: `scripts/update-hydat.sh`; agents may run it** (owner 2026-12-03: "update hydat is okay to run"). It rebuilds through
    `scripts/heavy.sh`, uploads nothing and prints the release command. Every feed run writes what is due
    (`index.json` `maintenance`, with the exact command) and tells the owner once through `FEED_NOTIFY_URL`.

The other owner calls are stated where they apply: A1, A7, A8, W48 (the bump, 1.0.0), 12 (unplaced pieces), 38
(gauge demotions), 54 (the steelhead list).
