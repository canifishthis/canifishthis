#!/usr/bin/env bash
#
# FAST-FAIL (T483, AGENTS 20a): the cheap checks that stop a doomed long job in a minute or two. Target <= 2 min.
#
#   ./scripts/fast-fail.sh            run every item; exits non-zero on the FIRST failure (its output is shown whole)
#   FAST_FAIL_ONLY=<regex> …          only the steps whose name matches (rerun one failed step); says PARTIAL, not a pass
#   FAST_FAIL_ALL=1 …                 (T666 item 3) go on past a failed step and end with the list of EVERY step that
#                                     failed (exit 1); `pipeline release` preflight runs it so, and reads the list from
#                                     FAST_FAIL_REPORT=<file> (one failed step name per line). caught (build 27,
#                                     2026-11-11): six release runs, each stopped by the next single failure.
#   FAST_FAIL_DATA=1 …                (T978) also run the DATA-STATE steps (named "data: …"): they read what THIS machine
#                                     holds and git does not — the owner's review marks, the live atlas registry, the
#                                     release LATEST names, the kept SEO snapshot — so they belong to the DATA release,
#                                     never to an app build or a lane's run. `pipeline release` preflight sets it
#                                     (`release.run_fast_fail`); without it each one prints that it was left to the data
#                                     release and is counted as not run. caught (0.8.4 production build, 2026-11-20):
#                                     "review marks have landed" passed only in the main checkout (the marks are there)
#                                     and "every curated override id names a water" raised in a worktree with no atlas.
#
# Run it before any long job (build, release, APK, emulator, full suite) and while a build waits. scripts/heavy.sh does
# NOT run it (T661, 2026-11-22: the gate parked in T535 was dropped — it would have run these app + pipeline checks
# before every atlas, reach, pre-push and follow-test job as well, keyed on HEAD): the long jobs' entry points do.
# `python -m pipeline release --staging` (preflight), deploy/staging/build-apk.sh and build-ios-testflight.sh (before the
# lock: deploy/lib/build-links.sh build_gates) run it themselves; their `--no-fast-fail <reason>` escape prints the
# reason. Output is unfiltered (never through rtk: it has reported false passes, memory rtk-pytest-false-pass).
#
# "CHANGED" = the working tree (uncommitted + untracked) and the commits not yet on origin/main (the trunk, T995),
# i.e. everything since `git merge-base HEAD origin/main`. FAST_FAIL_BASE=<rev> names another base.
#
# THE LIST GROWS (AGENTS 20a): a failure that showed up late (after a long job, at review, on the device) and that a
# cheap check could have caught is added here, in the same change as its fix, with a "caught:" line naming it.
# Checks that need a release or an out-dir live where those are known: `pipeline/release.py` preflight (branch pushed,
# T484) and `pipeline.deliver all --out-dir` (scratch release root holds tiles + basemap).
# caught (T512, 2026-11-08): Play builds 20 and 21 shipped the wrong map library, found only from the owner's phone
# trace: `deploy/staging/build-apk.sh` checks the built APK/AAB's map library (T1433: Mapbox's, no MapLibre) before
# anything is copied, committed or uploaded.
# caught (2026-11-09), outside this script, where the context is: the staging site older than the release's min app
# (`deliver.release.site_gate`, run by `pipeline release` preflight and deploy/staging/upload.sh before any upload); the
# live reach baseline lost to a `pipeline build` outside a release (`pipeline build` keeps LATEST's copy before reach
# reruns, `release.keep_baseline`); `--accept-diff` compared by bytes (now by content, `release.diff_content_sha`);
# `session.sh --build` with MLN_LOCAL_MAVEN and no TESTBED_APK_TAG failing after the heavy lock (heavy.sh runs a script's
# `heavy-precheck` before the lock).
set -euo pipefail
cd "$(dirname "$0")/.."
# (T995) the trunk, named once: scripts/ci_paths.py
TRUNK=$(python3 scripts/ci_paths.py trunk)
# the test environment (T667 slice 7): PY, one fresh PYTHONPYCACHEPREFIX per run (T638 item 3), CI's marker expression
. scripts/test-env.sh
test_env_pycache
t0=$SECONDS
ran=0; not_run=0; data_left=0; failed=()
# (T1493 step 6, G2) EVERY STEP HAS A KIND. CI-provable (`ci`): it reads only the tree, so a CI run of the same tree
# proves it. Machine-state (`machine`): it reads THIS Mac (its data, LATEST, the corpus on disk, macOS tools), so no
# tree proof ever stands in for it. Every `data: …` step is machine-state; the others are named here. Only a `ci` step
# may ever be skipped by a proof (plan step 7). `FAST_FAIL_KINDS=1 scripts/fast-fail.sh` prints `<kind><TAB><step>`
# for every step, runs none and exits 3 (never a pass); pipeline/tests/test_fast_fail_kinds.py pins this list.
MACHINE_STATE=(
  "heavy.sh shell test (heavy.sh changed)"                              # memory_pressure, sysctl: macOS only
  "every curated cut label names a place"                               # --with-data: the live atlas on this Mac
  "every classified water the book prints is in the corpus as printed"  # this Mac's corpus state
)
step_kind() {
  local m
  [[ $1 == "data: "* ]] && { echo machine; return 0; }
  for m in "${MACHINE_STATE[@]}"; do [[ $1 == "$m" ]] && { echo machine; return 0; }; done
  echo ci
}
step() {
  if [[ -n ${FAST_FAIL_KINDS:-} ]]; then printf '%s\t%s\n' "$(step_kind "$1")" "$1"; return 0; fi
  if [[ -n ${FAST_FAIL_ONLY:-} && ! $1 =~ $FAST_FAIL_ONLY ]]; then not_run=$((not_run + 1)); return 0; fi
  # (T978) a data-state step runs only for the data release (FAST_FAIL_DATA=1); elsewhere it says so, by name
  if [[ $1 == "data: "* && ${FAST_FAIL_DATA:-} != 1 ]]; then
    data_left=$((data_left + 1)); echo "── $1"
    echo "   (left to the data release: it reads this machine's data, not the code; FAST_FAIL_DATA=1 runs it)"
    return 0
  fi
  local s=$SECONDS name=$1 rc; ran=$((ran + 1)); current_step=$1; echo "── $1"; shift
  if [[ -n ${FAST_FAIL_ALL:-} ]]; then
    # a subshell OUTSIDE any `if` / `||`, so `set -e` still stops the step at its own first failing command
    set +e; ( set -e; "$@" ); rc=$?; set -e
    if (( rc )); then
      failed+=("$name"); echo "   FAILED (rc=$rc, $((SECONDS - s)) s) — going on (FAST_FAIL_ALL): the list is at the end"
      return 0
    fi
  else
    "$@"
  fi
  echo "   ok ($((SECONDS - s)) s)"
}
# (T1493 step 0) the run as one gate-log line (scripts/gate_log.py says its own failure); never under the selftest
gate_line() {  # <PASS|FAIL|PARTIAL> <detail>
  [[ -n ${FAST_FAIL_SELFTEST:-}${FAST_FAIL_KINDS:-} ]] && return 0
  gate_logged=1
  python3 scripts/gate_log.py line --stage fast-fail --seconds "$((SECONDS - t0))" --result "$1" --detail "$2"
}
# a step that stops the run under `set -e` (no FAST_FAIL_ALL) never reaches finish(): its line is written on the way out.
# test-env.sh's own EXIT trap (it removes this run's PYTHONPYCACHEPREFIX) still runs after it: a second `trap` replaces
# the first, so its command is read and called here
ff_prev_exit=$(trap -p EXIT | sed -E "s/^trap -- '(.*)' EXIT\$/\1/")
ff_on_exit() {
  local rc=$1
  (( rc )) && [[ -z ${gate_logged:-} ]] && gate_line FAIL "stopped at: ${current_step:-before the first step} (rc=$rc)"
  [[ -n $ff_prev_exit ]] && eval "$ff_prev_exit"
  return 0
}
trap 'ff_on_exit $?' EXIT
finish() {
  local f
  # (G2) the kinds were listed and NOTHING RAN: exit 3, so a caller that inherited FAST_FAIL_KINDS never reads a pass
  [[ -n ${FAST_FAIL_KINDS:-} ]] && { echo "fast-fail: FAST_FAIL_KINDS: kinds listed, no step ran (exit 3: never a pass)" >&2; exit 3; }
  [[ -n ${FAST_FAIL_REPORT:-} ]] && printf '%s\n' ${failed[@]+"${failed[@]}"} > "$FAST_FAIL_REPORT"
  if (( ${#failed[@]} )); then
    gate_line FAIL "$ran run; failed: $(IFS=';'; echo "${failed[*]}")"
    echo "fast-fail: ${#failed[@]} step(s) FAILED of $ran run ($((SECONDS - t0)) s) — each one's output is above:" >&2
    for f in "${failed[@]}"; do echo "  - $f" >&2; done
    echo "  rerun one: FAST_FAIL_ONLY='<part of its name>' ./scripts/fast-fail.sh" >&2
    exit 1
  fi
  if [[ -n ${FAST_FAIL_ONLY:-} ]]; then
    gate_line PARTIAL "only=$FAST_FAIL_ONLY; $ran run"
    echo "fast-fail: PARTIAL (FAST_FAIL_ONLY=$FAST_FAIL_ONLY): $ran step(s) passed, $not_run not run — not a full pass, $((SECONDS - t0)) s"
    exit 0
  fi
  gate_line PASS "$ran run; $data_left data-state left"
  if (( data_left )); then
    echo "fast-fail: all passed in $((SECONDS - t0)) s ($data_left data-state step(s) left to the data release: FAST_FAIL_DATA=1)"
  else
    echo "fast-fail: all passed in $((SECONDS - t0)) s"
  fi
}
# (T666) the runner's own test (pipeline/tests/test_release_follows.py): two stand-in steps instead of the list, so
# "stops at the first" and "lists every failure" are proved without running a real check
if [[ ${FAST_FAIL_SELFTEST:-} == data ]]; then   # (T978) a data-state step runs only with FAST_FAIL_DATA=1
  step "selftest: a code step" true
  step "data: selftest: a data step that fails" false
  finish; exit 0
fi
if [[ -n ${FAST_FAIL_SELFTEST:-} ]]; then
  selftest_fails() { echo "   selftest: before"; false; echo "   selftest: NOT REACHED"; }
  step "selftest: a step that fails" selftest_fails
  step "selftest: a step that passes" true
  step "selftest: a second step that fails" false
  finish; exit 0
fi

if [[ -n ${FAST_FAIL_BASE:-} ]]; then
  BASE=$(git rev-parse --verify "$FAST_FAIL_BASE^{commit}")
else
  git rev-parse -q --verify "origin/$TRUNK" >/dev/null \
    || { echo "fast-fail: no origin/$TRUNK to diff against — git fetch origin $TRUNK, or FAST_FAIL_BASE=<rev>" >&2; exit 1; }
  BASE=$(git merge-base HEAD "origin/$TRUNK")
fi
# changed / added paths since BASE (working tree included), plus untracked files; deleted paths are left out
CHANGED=$( { git diff --name-only --diff-filter=ACMR "$BASE"; git ls-files --others --exclude-standard; } | sort -u)
echo "fast-fail: base $(git rev-parse --short "$BASE"), $(grep -c . <<<"$CHANGED" || true) changed path(s)"
# (T533) say what "changed" is, so a run against a release / APK base shows what it checks
if [[ -n $CHANGED ]]; then head -12 <<<"$CHANGED" | sed 's/^/   changed: /'; (( $(grep -c . <<<"$CHANGED") > 12 )) && echo "   changed: …"; fi

# caught: merge/cherry-pick resolvers leaving conflict markers in files that then built (memory merge-resolver-markers)
conflict_markers() {
  if git grep -n -I --untracked -E '^(<<<<<<<|>>>>>>>)( |$)'; then
    echo "fast-fail: conflict markers above — resolve them" >&2; return 1
  fi
}
step "no conflict markers" conflict_markers

# caught (T1339, 2026-11-30): data-worker.js gained an import with no extension; vitest bundles that, plain node cannot resolve it,
# and only a Python-wrapped node test 18 minutes into before_pr.sh said so. Every plain-JS file under deploy/ and what it
# imports is resolved the way node does (no module is run); 0.2 s
step "deploy/ plain-JS imports resolve under node (T1339)" node scripts/check-plain-imports.mjs

# caught (T1417, 2026-12-05): build-ios-sim.sh was edited while a build ran (bash reads a script as it goes), died of
# "line 70: syntax error" and heavy.sh still said "done rc=0": no app, a green-looking job. A deploy/ or scripts/ shell
# script that does not parse fails here, before any long job starts.
shell_syntax() {
  local f bad=0
  for f in deploy/*/*.sh scripts/*.sh app/tools/testbed/*.sh; do
    [[ -f $f ]] && ! bash -n "$f" && bad=1
  done
  (( bad == 0 )) || { echo "fast-fail: shell scripts above do not parse" >&2; return 1; }
}
step "shell scripts parse (bash -n)" shell_syntax

# caught (2026-11-21, 0.8.5 merge): a lane committed its worktree's node_modules SYMLINKS ("node_modules/" in .gitignore
# matches only directories); merging one replaced the main checkout's real app/packages/ui/node_modules with a link to itself
no_tracked_node_modules() {
  if git ls-files | grep -E '(^|/)node_modules(/|$)'; then
    echo "fast-fail: node_modules tracked above — git rm --cached it" >&2; return 1
  fi
}
step "no tracked node_modules" no_tracked_node_modules

# caught (T536, 2026-11-10): heavy.sh freed its lock while a stopped wrapper's job ran on, and read an empty memory
# reading as 0 % free (killing a healthy job). Its shell test (fake jobs, stubbed memory_pressure, scratch lanes, ~10 s)
# runs when heavy.sh or the test changes
heavy_test() {
  grep -qE '^scripts/(heavy\.sh|tests/heavy\.test\.sh)$' <<<"$CHANGED" || { echo "   (heavy.sh unchanged)"; return 0; }
  bash scripts/tests/heavy.test.sh
}
step "heavy.sh shell test (heavy.sh changed)" heavy_test

# (T666 item 6) the bounded workflow-start retry the staging upload uses: its shell test (a stand-in gh, ~2 s) runs when
# the script or its test changes
start_workflow_test() {
  grep -qE '^scripts/(start-workflow\.sh|tests/start-workflow\.test\.sh)$' <<<"$CHANGED" || { echo "   (start-workflow.sh unchanged)"; return 0; }
  bash scripts/tests/start-workflow.test.sh
}
step "start-workflow.sh shell test (start-workflow.sh changed)" start_workflow_test

# caught (T538, 2026-11-10): build-apk.sh only warned on an app version with no changelog entry and published empty
# notes ("No notes were published"); 0.1 s (also in pnpm check:fast)
step "app version has its changelog entry (newest)" node scripts/check-changelog.mjs

# caught (T555 item 4, 2026-11-11): the release's app-version gate knew paint and salmon only; water/3 and geo/2 shipped
# on a minAppVersion set by hand. The gate is now derived from what each app version reads (app_reads.json): a format
# moved with no app version bump, or a version with no row, fails here; 0.2 s (also in pnpm check:fast)
step "app version recorded in the app-reads table (the release gate's source)" "$PY" -m pipeline.tools.emit.app_reads --check

# (T535) CI's cheap steps, each read from .github/workflows/pipeline-ci.yml by its name and run as written there, so
# the list has one home (< 1 s each, measured 2026-11-10). caught: these failed only on CI after the push.
ci_step() {   # ci_step <step name>: run that pipeline-ci.yml step's `run` in a per-run temp file (`python` = the venv's)
  local f rc
  f=$(mktemp "${TMPDIR:-/tmp}/fast-fail-ci.XXXXXX")
  "$PY" -c 'import sys, yaml
steps = [s for j in yaml.safe_load(open(".github/workflows/pipeline-ci.yml"))["jobs"].values() for s in j["steps"]
         if s.get("name") == sys.argv[1]]
assert len(steps) == 1, f"pipeline-ci.yml: step {sys.argv[1]!r} found {len(steps)} times"
sys.stdout.write(steps[0]["run"])' "$1" > "$f"
  rc=$?
  if (( rc == 0 )); then PATH="$PWD/.venv/bin:$PATH" bash -e "$f"; rc=$?; fi
  rm -f "$f"; return $rc
}
step "CI: every curated path resolves" ci_step "Every curated path resolves"
step "CI: committed match artifacts in step with their rosters" ci_step "Committed match artifacts are in step with their rosters"
step "CI: hand-edited waters files are sound" ci_step "Hand-edited waters files are sound"
step "CI: generated files are current" ci_step "Generated files are current (gauge policy, calendar, release contract, answers model)"

# caught 2026-11-07: three test files merged with no smoke.txt id (test_dfo_tidal_water, test_lake_through_river,
# test_tile_smooth), found only by the Tier 1 run after the merges; the guard was T432's test_smoke_coverage. Since T667 D6
# (2026-11-14) the set is derived (pipeline/tests/smoke.py), so a new file is in it by construction; this pins the rule (~2 s)
# (T1193) every named-file pytest step below says its tier: `--with-data` (-m "not slow", what a plain pytest ran before
# a plain pytest became the no-data tier) or CI's `-m "$markers"`; none leans on the default
step "smoke set is derived by rule" "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_smoke_coverage.py

# caught (2026-11-09): a committed `pytest.skip` failed test_no_silent_skips only in the full suite. A changed pipeline
# test file runs that guard here (~1 s)
silent_skips() {
  grep -qE '^pipeline/(.*/)?(test_[^/]*|conftest)\.py$|^conftest\.py$' <<<"$CHANGED" \
    || { echo "   (no pipeline test file changed)"; return 0; }
  "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_no_silent_skips.py
}
step "no silent skips (a pipeline test file changed)" silent_skips

# caught 2026-11-14 (CI red on b07996827): pipeline/deliver/release/live_counts.py read the curated tree and wrote a
# file, unclassified; its lane ran only the tests of the files it changed. A changed pipeline / review-app Python file
# runs the one-writer scan (AGENTS 36b, ~2 s)
curated_writer() {
  grep -qE '^(pipeline|tools/curation-review/backend)/.*\.py$' <<<"$CHANGED" \
    || { echo "   (no pipeline Python file changed)"; return 0; }
  "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_curated_writer.py
}
step "one writer for curated data (a pipeline Python file changed)" curated_writer

# caught 2026-11-14 (CI red on acd561469): pipeline/tools/mini_release.py split and joined watershed codes by hand
# (`"-".join`, `.split("-")`) where pipeline.common.utils.wsc owns them. A changed pipeline Python file runs the scan (~1 s)
wsc_scan() {
  grep -qE '^(pipeline|tools/curation-review)/.*\.py$' <<<"$CHANGED" \
    || { echo "   (no pipeline Python file changed)"; return 0; }
  "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_wsc_relation.py
}
step "watershed codes read only in wsc.py (a pipeline Python file changed)" wsc_scan

# caught 2026-11-14 (T667 slice 8): the tile export drew the configured gpkg's areas and the bundle read HYDAT, the
# gpkg, clim.json and the DFO feed from the live tree whatever it was given — found only by running the chain on the
# invented world. A changed atlas / deliver / gauges module or mini fixture runs the mini chain twice (~10 s, no data)
# caught 2026-11-15 (CI red; T788 item 3): a pipeline/regs change (the DFO typing, the catalogue) moved the mini release
# and nothing here ran it — regs is in the trigger
# (T978, 0.8.4 production build 2026-11-20) the committed mini release was stale after merges and only the build's
# fast-fail found it: the trigger named four pipeline folders and grew one folder per miss. It is now every input the
# mini chain can read — any pipeline source outside the tests (its fixtures in), the curated tree, the config, the pins
# — so the lane's own run and the run after a merge (the default base: every unpushed commit) re-check it.
# pipeline-ci.yml's "The committed mini release matches a rebuild" is the same check on every push.
mini_inputs_changed() {
  # one reader of the whole list (no `| grep -q`: under pipefail its early exit SIGPIPEs the grep before it, and a big
  # base read as "nothing changed" — review of T978)
  awk '/^pipeline\// && !/^pipeline\/tests\// && !/\.md$/ {f = 1} END {exit !f}' <<<"$CHANGED" && return 0
  grep -qE '^pipeline/tests/fixtures/mini/|^app/packages/data/dev/mini-release/|^data/curated/|^(config\.yaml|project_config\.py|requirements\.txt|constraints\.txt)$' <<<"$CHANGED"
}
mini_chain() {
  mini_inputs_changed || { echo "   (no input of the mini chain changed: pipeline source, its fixtures, curated, config)"; return 0; }
  "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_mini_release.py pipeline/tests/test_mini_deliver_inputs.py \
    pipeline/tests/test_export_claims.py
  # (T667 slice 8) and the committed copy the app's tests read still matches a rebuild (~8 s, by content)
  "$PY" -m pipeline.tools.mini_release --check
}
step "the mini chain on invented data (an input of it changed)" mini_chain

# caught 2026-11-14 (CI red on 931f14e75): test_liveness's scan of every pipeline file refused mini_release reading
# a station's `active` / `realtime` itself; the lane ran only the tests importing the modules it changed, and a scan
# imports nothing. A changed pipeline Python file runs every test file that walks the pipeline's sources (found by
# the same grep each time, so a new scanner joins by itself), CI's markers (~40 s). Two are left out: their time is
# the review app's own fixtures, not the scan (test_review_screen 83 s, test_review_marks 15 s), and CI runs them.
# (T791 item 3, owner 2026-11-16 "Yes, as proposed") the release preflight sets FAST_FAIL_FRESH_COPY_NEXT when its
# fresh-copy run (the whole no-data tier on a clean clone) follows in the same preflight: the in-place whole tier and its
# two subsets here (source scanners, review tests) ran the same tests twice more, ~27 min over one night's attempts
fresh_copy_next() {
  [[ ${FAST_FAIL_FRESH_COPY_NEXT:-} == 1 ]] || return 1
  echo "   (left to the release's fresh-copy run, next in this preflight: the whole no-data tier on a clean clone)"
}
# (T993 item 15) and FAST_FAIL_FOLLOWS_NEXT when its follows stage runs the same checks on the candidate later in the same
# release (each check:fast gate on its own and the feeds worker suite, after the re-cut): run once, there
follows_next() {
  [[ ${FAST_FAIL_FOLLOWS_NEXT:-} == 1 ]] || return 1
  echo "   (left to the release's follows stage: it runs this on the candidate, after the re-cut)"
}
source_scanners() {
  grep -qE '^pipeline/.*\.py$' <<<"$CHANGED" || { echo "   (no pipeline Python file changed)"; return 0; }
  fresh_copy_next && return 0
  local files
  files=$(git grep -l -E 'rglob\("\*\.py"\)|glob\("\*\*/\*\.py"\)|_py_sources\(|walk\(.*pipeline' -- 'pipeline/tests/test_*.py' \
    | grep -vE 'test_review_(screen|marks)\.py$')
  # shellcheck disable=SC2086
  local markers; markers=$(no_data_markers) || return 1
  "$PY" -m pytest -q -p no:cacheprovider -m "$markers" $files
}
step "every source scanner (a pipeline Python file changed)" source_scanners

# caught 2026-11-15 (CI red on 189458c93 and 67c9b32f1): T742 B dropped `historic_only`'s groups argument and T742 C made
# `search_splits` read the atlas registry; test_marks_never_orphaned still passed the groups and
# test_review_checklist's cut-search test (data-free) now read the build. The lanes ran `test_review_*` / `test_dfo_*`
# directly in the DATA tier, so the build was visible and the first file was not in the run at all. A changed review
# module (pipeline/regs/review, the review app's backend) runs EVERY test file that reads review code (found by the
# same grep each time, so a new one joins by itself) under CI's markers, which hide this machine's builds (tiers.py)
review_tests() {
  grep -qE '^(pipeline/regs/review|tools/curation-review/backend)/.*\.py$' <<<"$CHANGED" \
    || { echo "   (no review module changed)"; return 0; }
  fresh_copy_next && return 0
  local files markers
  files=$(git grep -l -E 'pipeline\.regs\.review|regs\.review import|tools/curation-review' -- 'pipeline/tests/test_*.py')
  markers=$(no_data_markers) || return 1
  # shellcheck disable=SC2086
  "$PY" -m pytest -q -p no:cacheprovider -m "$markers" $files
}
step "every review test, CI's tier (a review module changed)" review_tests

# caught 2026-11-14 (CI red on b07996827): scripts/test-env.sh hard-coded .venv/bin/python, which a hosted runner has
# not; nothing ran the contract's test before the push. A changed scripts/test-*.sh, test-env runner or tiers file runs
# it (~1 s; it also proves the source stops naming PIPELINE_PY when no interpreter is found)
test_env_contract() {
  grep -qE '^scripts/(test-[^/]*|pytest-chunked|fast-fail|fresh-copy-tests)\.sh$|^pipeline/tests/(tiers|test_test_env|conftest)\.py$|^conftest\.py$|^\.github/workflows/pipeline-ci\.yml$' <<<"$CHANGED" \
    || { echo "   (no test-environment file changed)"; return 0; }
  "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_test_env.py
}
step "test-environment contract (a test-env file changed)" test_env_contract

# (T1193) the root Makefile wraps scripts by path: a renamed script or a verb with no `## ` line breaks `make` or its
# list. A changed Makefile runs its test (~2 s: every verb listed and resolving, the guards naming their fix)
makefile_verbs() {
  grep -qE '^Makefile$|^scripts/app-dev\.sh$' <<<"$CHANGED" || { echo "   (the Makefile did not change)"; return 0; }
  "$PY" -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_makefile.py
}
step "make verbs resolve (the Makefile changed)" makefile_verbs

# caught (T667, 2026-11-11): 158 test files read the live tree past the helper or typed one build's section number,
# part number or digest, so every rebuild and release meant hand edits to tests and 13 were red from build to promote.
# A test file off its anchor fails here with what to write instead (< 2 s, every test file, no baseline; the app half
# is `pnpm anchors` in check:fast below)
step "test anchors (pipeline: no test file off its anchor)" "$PY" -m pipeline.tests.anchors

# caught (2026-11-09, CI run 42723032360): `REPO_ROOT / "data" / "release"` (T517 name_check) failed CI's "No hardcoded
# curated or source paths" gate after the push; that gate is a grep (< 1 s), run here from the workflow itself
# (T535: through ci_step, a per-run mktemp file; the one fixed temp path let two lanes run each other's half-written copy)
step "no hardcoded curated or source paths (CI's gate)" ci_step "No hardcoded curated or source paths"

# caught: a syntax error in a changed pipeline module surfacing only when a build stage imported it, an hour in
py_compiles() {
  local files=() f
  while IFS= read -r f; do [[ $f == *.py && -f $f ]] && files+=("$f"); done <<<"$CHANGED"
  (( ${#files[@]} )) || { echo "   (no Python changed)"; return 0; }
  echo "   compiling ${#files[@]} changed Python file(s)"
  "$PY" - "${files[@]}" <<'EOF'
import sys
bad = 0
for p in sys.argv[1:]:
    try:
        compile(open(p, encoding="utf-8").read(), p, "exec")
    except SyntaxError as e:
        bad += 1
        print(f"fast-fail: {p}:{e.lineno}: {e.msg}", file=sys.stderr)
sys.exit(1 if bad else 0)
EOF
}
step "changed Python compiles" py_compiles

# caught (2026-11-09): T517 bumped `inseason-links/3` in Python and core but the feeds worker still required /2, found
# only on the deployed worker; every Python-written format the app / worker reads must have ONE value on both sides
step "format pairs (Python writer = app / worker reader)" "$PY" scripts/check-format-pairs.py
# caught (2026-11-13, T708): a cuts.json label naming no place outside its brackets stopped the atlas build after 9 min
# (`splits.label_problem`); the corpus test runs in a second
step "every curated cut label names a place" "$PY" -m pytest -q -p no:cacheprovider --with-data \
  pipeline/tests/test_splits.py::test_every_curated_label_names_a_place

# caught (2026-11-21, 0.8.5): core reworded the band words (T982 #3); `pnpm check` passed, but the feeds worker's card test
# pinned the old words and only GitHub's app-ci ran it (red on 4eece8ec, stopping the staging release). The worker
# imports core, so its suite runs here too (~15 s)
feeds_worker_tests() { follows_next && return 0; (cd app/workers/feeds && npx vitest run --root . >/dev/null 2>&1) || (cd app/workers/feeds && npx vitest run --root . 2>&1 | tail -30; exit 1); }
step "feeds worker tests (it imports core)" feeds_worker_tests

# caught (T556, 2026-11-11): the live feeds' formats were hand-copied per side (the 2026-11-09 failure above), and no
# test held the worker's DFO parser / fingerprint / row typing to the Python's since T431. The formats are generated
# from one table, and the Python's reading of the saved DFO pages is a committed vector file the worker's test must
# reproduce: a stale generated file or vector file fails here; 0.2 s + 1.5 s (also in `python -m pipeline.tools.emit --check`)
step "feed formats generated from the one table" "$PY" -m pipeline.tools.emit.feed_formats --check
step "DFO parity vectors are what the Python reads (the worker's test reproduces them)" "$PY" -m pipeline.tools.emit.dfo_vectors --check
# (T810 V-py) the same pin for the trout table: the committed vectors are the committed trout fixture's cells (a vector
# edited by hand, or a fixture re-cut without them, fails here; scripts/trout-refresh.sh writes both)
step "trout table vectors are the trout fixture's cells (the app's reader reproduces them)" "$PY" -m pipeline.tools.emit.trout_vectors --check
# (T1357) the same pin for the access tags: the committed vectors are the composer's frames of input.json, and the .bin
# the encoder's bytes of them (a word moved in answers/access/words.py fails here until the vectors are written again)
step "access tags vectors are the composer's (the app's reader reproduces them)" "$PY" -m pipeline.tools.emit.access_vectors --check

# (T978) THE DATA-STATE STEPS below ("data: …") read this machine's data, not the code: run only with FAST_FAIL_DATA=1
# (the data release's preflight), never in an app build or a lane's run (the header).
# caught (2026-11-09): after LATEST moved, `pnpm check` failed in conformance until regs-recut/sync.mjs re-cut the goldens;
# taps.json meta.store must be the store of LATEST's water file, or this names the sync command
step "data: goldens cut from LATEST" "$PY" scripts/check-goldens-paired.py

# caught (2026-11-09, T545): two of the owner's DFO marks (Chilliwack/Vedder, saved in one group) never reached
# dfo_salmon/places/region-2.json and read "saved"; no build or release looked. Read-only, ~2 s: every mark in force is
# in its curated file, or is on the dated allow-list (`pipeline/regs/review/apply.py` NOT_LANDED_OK)
step "data: review marks have landed in their curated files" "$PY" -m pipeline.regs.review.apply --check --waiting-ok

# (T786, owner 2026-11-17: "do not ship \"wrong\" places") a place whose latest review save is "wrong" / "unsure" with no
# extent fix shipped its older drawing (Sproat, Stamp Falls, the Region 3 Fraser on staging 11-16). Read-only, instant:
# refuses while one is listed, live or dormant; only a dated WRONG_SAVE_OK row (pipeline/regs/review/wrong_saves.py) passes
step "data: no place ships on a wrong save with no fix" "$PY" -m pipeline.regs.review.wrong_saves --check

# (T841, owner 2026-11-17: "make sure we capture all classified waters whether labeled by symbol or by tributary of
# something") the bundle's symbol cross-check only PRINTED a CW glyph with no designation; nothing held a parse to the
# book's classified rows. Instant, corpus only: every row the book prints with the CW glyph or a "Class I/II water" is
# in the corpus with its classes, its tributaries and its glyph (BOOK in pipeline/regs/classified_waters.py); the
# release's checks stage runs the same gate with --bundle on the candidate (the licence on every section it binds)
step "every classified water the book prints is in the corpus as printed" "$PY" -m pipeline.regs.classified_waters --check

# caught (2026-11-10, T546/T632): OKANAGAN RIVER OXBOWS pinned 26 wsc ids no registry item carries; the row bound the
# rest with nothing said. Owner 2026-11-11: no build runs with a dead override id (the reach run refuses it too).
# Reads the live atlas's registry.json (~2 s); a missing build raises naming the command that makes it
step "data: every curated override id names the live atlas's water" "$PY" -m pipeline.regs.matching.matcher

# (T1268) what would stop a tiles build in its depth step, in seconds: every shipping frozen placing's zip proved
# against the committed list and the sha256 frozen with it, and its lake item in the live build's registry (a re-cut's
# new atlas). Whether the placed set is current is only SAID: the tiles stage remakes a stale one (rule 62); the size
# gate is the producer's own (it refuses before writing). "No frozen placings" passes
step "data: the frozen depth placings' zips and lake items hold for the live build" "$PY" -m pipeline.bathymetry.placed_contours --check

# (T535) every `pnpm check` gate but the vitest suite, from its one home `app/package.json` `check:fast` (~21 s for 17
# gates, measured 2026-11-10: colours 6 s, promises 4 s, typecheck:seo 3 s, knip 2 s, the rest < 1 s each). It holds
# what fast-fail ran by hand before: the ticket ledger (T84, T437), colours (2026-11-07 pin-study hex, T481), answers
# not stale (2026-11-07, found at the end of a release), the app typecheck (2026-11-07 TS6133, 1b84c5ae6). The whole
# vitest suite stays `pnpm check` (Tier 1); the changed files' tests run below.
# caught 2026-11-15 (CI red on e0785054a): T750 removed WaterMapView's Chooser (tools/back-layers.test.ts still listed it)
# and T737 added two swallowing catches (tools/failures.test.ts pins each file's count); both lanes ran their targeted
# tests + `pnpm check:fast`, which ran no vitest, and the two inventories import none of what they scan, so no sibling
# test finds them. check:fast now ends with `pnpm inventories` (those two files, ~3 s), whatever changed.
app_gates() { follows_next && return 0; pnpm -C app run -s check:fast; }
step "app gates (pnpm check:fast: every pnpm check gate but vitest)" app_gates

# caught (2026-11-09, CI run 42717971280): 15 tests red on CI only — tests without a `needs_*` marker read the local
# atlas build (T522's deliver chain resolved it before its stub; the review 503 test read the registry first) and every
# local run passed because the build is here. The changed pipeline test files run as CI runs them: the data tiers
# deselected and this machine's builds hidden (a no-data tier always hides them: pipeline/tests/tiers.py, T667 slice 7)
# (T535) the marker expression has ONE home, CI's "Tests" step (`pytest -q -m "<markers>"`), read from there
CI_MARKERS=$(no_data_markers) || exit 1
# (T533) a changed pipeline SOURCE file (not a test) can break any test. With FAST_FAIL_BASE (release preflight and
# build-apk.sh pass the commit the last shipped thing was built from) the whole no-data tier then runs, as CI's "Tests"
# step does, in chunks (scripts/pytest-chunked.sh: one process for the suite grows to ~111 GB) — minutes, once per ship.
# On the default base (the unpushed commits, every lane's everyday run) only the changed test files run, and it says so.
as_ci() {
  local tests src
  src=$(grep -E '^pipeline/.*\.py$' <<<"$CHANGED" | grep -vE '(^|/)(test_[^/]*|conftest)\.py$' | grep -vE '^pipeline/tests/' || true)
  if [[ -n $src && -n ${FAST_FAIL_BASE:-} ]]; then
    fresh_copy_next && return 0
    echo "   $(grep -c . <<<"$src") pipeline source file(s) changed ($(head -3 <<<"$src" | paste -sd' ' -)…): the whole no-data tier, as CI"
    bash scripts/pytest-chunked.sh -- -m "$CI_MARKERS"
    return
  fi
  [[ -n $src ]] && echo "   $(grep -c . <<<"$src") pipeline source file(s) changed: the whole no-data tier runs only with a ship base (FAST_FAIL_BASE); here the changed tests"
  tests=$(grep -E '^pipeline/tests/(.*/)?test_[^/]*\.py$' <<<"$CHANGED" | while IFS= read -r f; do [[ -f $f ]] && echo "$f"; done || true)
  [[ -n $tests ]] || { echo "   (no pipeline test file changed)"; return 0; }
  echo "   as CI: $(grep -c . <<<"$tests") test file(s): $(paste -sd' ' - <<<"$tests" | cut -c1-300)"
  # exit 5 = every test in them deselected (all data-tier): nothing CI runs, nothing to fail
  "$PY" -m pytest -q -p no:cacheprovider -m "$CI_MARKERS" $tests || [[ $? == 5 ]]
}
step "changed pipeline tests pass as CI runs them (no local builds)" as_ci

# caught (2026-11-09, T529): T517's re-cut made /changes 180 KB gzip (budget 30 KB), found only after a 15 min SEO build;
# the rules-key diff of the release the NEXT site is built on against the newest kept snapshot is ~7 s (skipped with no
# kept snapshot or no release folder). (T1351) That release is the CANDIDATE while one waits (`build --hold-latest`, the
# release's own build), else LATEST: during the 0.11.0 release the step measured the live 0.10.0 against 0.9's snapshot
# (6348 changed, already on the site) instead of the candidate the next site is built on.
changes_budget() {
  local r
  r=$(cat data/release/CANDIDATE 2>/dev/null) || r=""
  [ -n "$r" ] && [ -d "data/release/$r" ] || { r=$(cat data/release/LATEST 2>/dev/null) || { echo "   (no LATEST)"; return 0; }; }
  [ -d "data/release/$r" ] && [ -d app/dist/seo-snapshots ] || { echo "   (no release folder or kept snapshot)"; return 0; }
  echo "   release measured: $r"
  node app/tools/build-seo.mjs --release-dir "data/release/$r" --check-changes
}
step "data: /changes within budget (the candidate, else LATEST, vs kept snapshot)" changes_budget

# (T535) the review app was outside every gate: a frontend break was found when the owner restarted the app. Its
# frontend typechecks (tsc --noEmit, ~2.5 s) when a tools/curation-review/frontend file changed
review_frontend() {
  grep -qE '^tools/curation-review/frontend/.*\.(ts|tsx)$|^tools/curation-review/frontend/(package\.json|tsconfig[^/]*\.json)$' <<<"$CHANGED" \
    || { echo "   (no review frontend file changed)"; return 0; }
  # (T978) a worktree has no node_modules of its own: said with the fix, never a bare "No such file"
  [[ -x tools/curation-review/frontend/node_modules/.bin/tsc ]] || {
    echo "fast-fail: no tools/curation-review/frontend/node_modules (a worktree or fresh clone): (cd tools/curation-review/frontend && npm ci)" >&2; return 1; }
  tools/curation-review/frontend/node_modules/.bin/tsc --noEmit -p tools/curation-review/frontend
}
step "review app frontend typechecks (a frontend file changed)" review_frontend

# (T535) ... and its backend's tests run as CI runs them when a tools/curation-review/backend file changed: the
# test_curation_review_* files, one process each (~30 s; scripts/pytest-chunked.sh, T638: one process grew to 60 GB)
review_backend() {
  grep -qE '^tools/curation-review/backend/' <<<"$CHANGED" || { echo "   (no review backend file changed)"; return 0; }
  bash scripts/pytest-chunked.sh --only '/test_curation_review' -- -m "$CI_MARKERS"
}
step "review app backend tests (a backend file changed)" review_backend

# caught: a change breaking the tests of the files it touched, found only by the full suite or `pnpm check` later.
# The changed test files, plus each changed source's own sibling test (X.ts -> X.test.ts/.tsx). Not `vitest related`:
# its import graph pulls most of the suite in for one core file (> 2 min); the full suite stays `pnpm check` (Tier 1).
vitest_changed() {
  local tests=() f b t
  while IFS= read -r f; do
    [[ $f == app/* && $f != */node_modules/* && -f $f && $f =~ \.(ts|tsx|mjs|js)$ ]] || continue
    # the feeds worker has its own vitest root (its step above); the app's projects find none of its files
    [[ $f == app/workers/* ]] && continue
    if [[ $f =~ \.test\.(ts|tsx)$ ]]; then tests+=("${f#app/}"); continue; fi
    b=${f%.*}
    for t in "$b.test.ts" "$b.test.tsx"; do [[ -f $t ]] && tests+=("${t#app/}"); done
  done <<<"$CHANGED"
  # (T542) the scenarios name ids and labels in the app's screens: a changed screen re-checks them. caught (2026-11-23,
  # T997 round 2): a comment removed from packages/ui (waterMap.ts) held the only "Landstrom Bar" in the app source, and the
  # scan failed only at the pre-push hook: any changed app package re-checks them
  grep -qE '^app/(apps|packages)/' <<<"$CHANGED" && tests+=("tools/testbed-static.test.ts")
  # caught (2026-11-12, T681): a literal `borderRadius: 0` in shell/MapLegend.tsx failed tools/one-button.test.ts only in
  # CI — the tools/ gates that SCAN ui-native's source off disk import nothing of it, so no sibling rule finds them. A
  # changed ui-native file re-runs every such gate (22 files, ~6 s).
  if grep -qE '^app/packages/ui-native/src/' <<<"$CHANGED"; then
    while IFS= read -r t; do tests+=("$t"); done < <(cd app && grep -l "packages/ui-native/src" tools/*.test.ts \
      | xargs grep -l "readFileSync\|readdirSync")
  fi
  # caught (2026-11-14, T734): two failures only CI saw. tools/failures.test.ts (no silent fallback) scans every app
  # source file off disk and pins each file's unhandled-catch count, so a catch removed in packages/map broke it; and
  # changelog.ts has no sibling test (its order is pinned in core's appUpdate.test.ts: 0.7.10 sorted as a string).
  grep -qE '^app/(apps|packages)/.*\.(ts|tsx)$' <<<"$CHANGED" && tests+=("tools/failures.test.ts")
  # caught 2026-11-15 (CI red on e0785054a): tools/back-layers.test.ts inventories every back surface in apps/mobile, ui,
  # ui-native and map off disk; only a ui-native change ran it above. Any of its roots changed runs it
  grep -qE '^app/(apps/mobile|packages/(ui|ui-native|map))/src/.*\.(ts|tsx)$' <<<"$CHANGED" && tests+=("tools/back-layers.test.ts")
  grep -qE '^app/packages/core/src/changelog\.ts$' <<<"$CHANGED" && tests+=("packages/core/src/appUpdate.test.ts")
  (( ${#tests[@]} )) || { echo "   (no changed app file has a test)"; return 0; }
  tests=($(printf '%s\n' "${tests[@]}" | sort -u))
  echo "   vitest: ${#tests[@]} test file(s): ${tests[*]}"
  (cd app && pnpm exec vitest run "${tests[@]}")
}
step "vitest on changed app files" vitest_changed

finish
