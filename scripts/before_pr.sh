#!/usr/bin/env bash
#
# BEFORE THE MERGE (T1041, owner 2026-11-23 "Both"): the two suites the pre-push hook leaves to the PR, once,
# before the PR is enqueued (and again after a push that updates it):
#
#   scripts/before_pr.sh --enqueue
#                               (T1429, owner 2026-12-04) THE USUAL WAY: open the PR first, then run this beside its CI.
#                               The title and number are the PR's; it refuses unless HEAD (clean) is the PR's head.
#                               (T1493 step 3, G18) CI is the authority: it runs NO local suite and arms
#                               `gh pr merge --merge --auto` at once; GitHub queues the PR when `ci ok` is green. A
#                               DIRTY PR (a conflict) is refused (make sync). Seconds, not the old 30 minutes.
#   CI_OUTAGE="<reason>" scripts/before_pr.sh --enqueue
#                               GitHub's CI is down: the old local gate below (the two suites, or the docs-only run)
#                               runs first and arms the merge only on its PASS. An empty reason is refused.
#
#   scripts/before_pr.sh --title "<the PR title>" [--number N]
#                               FIRST (T1144) the title, as its merge commit "<title> (#N)" (what CI checks: at most 100
#                               characters, Conventional Commits), N = the next PR number (the highest PR/issue number
#                               `gh` knows + 1; --number overrides; no answer from gh and no --number: it stops, saying
#                               so). Then app-ci's whole vitest suite AND pipeline-ci's no-data tier, both through scripts/heavy.sh,
#                               at the same time on two heavy lanes; ends with ONE line:
#                               before-pr: PASS|FAIL (app suite rc=<n>, pipeline tier rc=<n>, <s> s); PASS adds `title <n>/<max> ok`
#
# DOCS-ONLY (T1281, owner 2026-11-28 "This is good ... Do it"): when EVERY path the branch changes against its merge base
# with origin/main is in scripts/ci_paths.py's docs area and no other (`python3 scripts/ci_paths.py docs-only`: tickets/,
# docs/, AGENTS.md, other top-level prose; any app/, pipeline/, scripts/, .github/, data/, config or unnamed file, a rename
# out of code, a deletion of code, an empty diff or a diff that cannot be computed means the FULL gate, the reason printed),
# the two suites are not run. It runs the title check, check-tickets and the vitest files that read docs and tickets
# (ci_paths.py DOCS_APP_TESTS: docs-ci's four), and ends with
#   before-pr: PASS|FAIL (docs-only: title <n>/<max> ok, tickets rc=<n>, docs tests rc=<n>, <s> s)
# "Docs-only" is strict by file kind: each path is *.md or tickets/ids/*; a .py, .json, image, ... under docs/ or tickets/
# takes the full gate (tests rglob the repo's .py files). Two env stand-ins exist, and the reason line names either one
# when it is set: BEFORE_PR_BASE="<ref>" (the merge-base ref, default origin/main) and BEFORE_PR_PATHS="<paths,
# newline-separated>" (stands in for the diff; the tests only). With BEFORE_PR_SELFTEST the docs-only run takes
# "<tickets rc> <docs tests rc>".
#
# Why: the hook (`.githooks/pre-push`) must stay short (git holds its connection to GitHub open while it runs; a ~10 min
# tier outlived it, 2026-11-22), so it runs only the tests the change reaches (`before_push.py --changed`, T1041). The
# whole suites catch what an import graph cannot (a fixture or a pinned JSON read off disk, a conftest); on 2026-11-23
# both red CI runs (#63 app vitest, #67 the no-data tier) were checks no local run had made, each an hour or two.
#
# The slots: the tier on HEAVY_LOCK, or heavy.sh's pool when unset; the app suite in the pool (T1384: any free slot),
# or on BEFORE_PR_APP_LOCK when set. Each waits for a slot and for free memory (heavy.sh's 30 % start gate). Each
# one's output goes to its own log (named at the end; a failed one's last lines are printed). Unfiltered, never rtk.
# (T1422) The cheap guards run first and a red one stops the run. A full PASS over a clean tree is recorded, so the
# pre-push hook leaves out the tests it proved. Each run adds a line to ~/.cache/canifishthis/gate-history.tsv
# (GATE_HISTORY) and removes before-pr.* log folders older than 3 days.
#
# BEFORE_PR_SELFTEST="<app rc> <tier rc>" stands the two suites in for exits of those codes (pipeline/tests/
# test_before_pr.py proves the verdict line with it; nothing else sets it).
set -uo pipefail
cd "$(dirname "$0")/.."
title="" number="" enqueue=0 started=$SECONDS
while (( $# )); do
  case $1 in
    --title) title=${2:-}; shift $(( $# > 1 ? 2 : 1 )) ;;
    --number) number=${2:-}; shift $(( $# > 1 ? 2 : 1 )) ;;
    --enqueue) enqueue=1; shift ;;
    *) echo "before-pr: unknown argument $1 (usage: before_pr.sh --enqueue | --title \"<the PR title>\" [--number N])" >&2; exit 2 ;;
  esac
done
# (T1429) PR FIRST: the PR is open already and CI runs beside this gate. --enqueue reads its title and number, refuses
# unless what is checked out (clean) is the PR's head, and puts it in the merge queue only on a PASS of that commit.
pr_head=""
at_pr_head() {  # prints why not; true when HEAD is the PR's head and nothing is uncommitted
  local now_head tree
  now_head=$(git rev-parse HEAD) || return 1
  tree=$(python3 scripts/gate_proof.py tree) || { echo "the working tree has uncommitted or untracked files"; return 1; }
  [[ $now_head == "$pr_head" ]] || { echo "HEAD ${now_head:0:12} is not the PR's head ${pr_head:0:12}: push (or pull) first"; return 1; }
}
outage=0
if [[ -n ${CI_OUTAGE+x} ]]; then   # (T1493 step 3) the local full gate behind one flag, its reason printed
  [[ -n ${CI_OUTAGE// /} ]] || { echo "before-pr: CI_OUTAGE needs a reason (CI_OUTAGE=\"<why CI cannot run>\"), which is printed" >&2; exit 2; }
  outage=1; echo "before-pr: CI_OUTAGE: $CI_OUTAGE (the local gate runs, as before step 3)"
fi
if (( enqueue )); then
  [[ -z $title && -z $number ]] || { echo "before-pr: --enqueue takes the title and number from the open PR: drop --title / --number" >&2; exit 2; }
  # the tests' stand-ins run no real suite, so with one set a real gh is never asked to merge
  gh=gh
  if [[ -n ${BEFORE_PR_SELFTEST:-}${BEFORE_PR_PATHS+x}${BEFORE_PR_BASE+x} ]]; then
    gh=${BEFORE_PR_FAKE_GH:-}
    [[ -n $gh ]] || { echo "before-pr: --enqueue is refused with BEFORE_PR_SELFTEST / BEFORE_PR_PATHS / BEFORE_PR_BASE set" >&2; exit 2; }
  fi
  trunk=$(python3 scripts/ci_paths.py trunk) || exit 2
  pr=$("$gh" pr view --json number,state,headRefOid,baseRefName,autoMergeRequest,title,mergeStateStatus \
       --jq '[.number, .state, .headRefOid, .baseRefName, (.autoMergeRequest != null), .title, .mergeStateStatus] | @tsv') \
    || { echo "before-pr: --enqueue: gh found no pull request for this branch: open it first (gh pr create)" >&2; exit 2; }
  IFS=$'\t' read -r number state pr_head base armed title merge_state <<<"$pr"
  # (T1493) right after a push GitHub can still name the old head for a few seconds: when HEAD is what the upstream
  # holds (pushed), ask again for up to 20 s before refusing (#779's first enqueue was refused this way)
  if [[ $gh == gh && $pr_head != "$(git rev-parse HEAD)" && "$(git rev-parse '@{u}' 2>/dev/null)" == "$(git rev-parse HEAD)" ]]; then
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      sleep 2
      pr_head=$("$gh" pr view "$number" --json headRefOid --jq .headRefOid) || break
      [[ $pr_head == "$(git rev-parse HEAD)" ]] && break
    done
  fi
  [[ $state == OPEN ]] || { echo "before-pr: --enqueue: PR #$number is $state, not OPEN" >&2; exit 2; }
  [[ $base == "$trunk" ]] || { echo "before-pr: --enqueue: PR #$number goes into $base, not $trunk: no merge queue guards it" >&2; exit 2; }
  [[ $merge_state != DIRTY ]] || { echo "before-pr: --enqueue: PR #$number has a conflict with $trunk (DIRTY): make sync, push, then run this again (nothing was run)" >&2; exit 2; }
  # an auto-merge armed by an earlier PASS would merge this commit before this gate says anything: off first
  if [[ $armed == true ]]; then
    "$gh" pr merge "$number" --disable-auto \
      || { echo "before-pr: --enqueue: could not turn off the auto-merge armed on #$number (above); nothing was run" >&2; exit 2; }
    echo "before-pr: turned off the auto-merge armed on #$number; it is armed again only on this run's PASS"
  fi
  why=$(at_pr_head) || { echo "before-pr: --enqueue: $why (nothing was run)" >&2; exit 2; }
fi
# every PASS ends here: with --enqueue the PR joins the queue, only if HEAD is still the commit that was checked
passed() {  # <the PASS line>
  echo "$1"
  (( enqueue )) || exit 0
  local why
  why=$(at_pr_head) || { echo "before-pr: PASSED but NOT enqueued: $why" >&2; exit 1; }
  "$gh" pr merge "$number" --merge --auto --match-head-commit "$pr_head" \
    || { echo "before-pr: PASSED but NOT enqueued: gh pr merge #$number failed (above)" >&2; exit 1; }
  echo "before-pr: enqueued #$number at ${pr_head:0:12}"
  exit 0
}
[[ -n $title ]] || { echo "before-pr: --title \"<the PR title>\" is required: its merge commit \"<title> (#N)\" is checked first (T1144)" >&2; exit 2; }
if [[ -z $number ]]; then
  # PRs and issues share one counter: the next PR number is the highest of either, plus one
  highest() { gh "$1" list --state all --limit 1 --json number --jq '.[0].number // 0'; }
  pr_n=$(highest pr) && issue_n=$(highest issue) \
    || { echo "before-pr: gh could not tell the next PR number: pass --number N (the title cannot be checked without it)" >&2; exit 2; }
  [[ $pr_n =~ ^[0-9]+$ && $issue_n =~ ^[0-9]+$ ]] \
    || { echo "before-pr: gh answered something that is not a number ($pr_n / $issue_n): pass --number N" >&2; exit 2; }
  number=$(( (pr_n > issue_n ? pr_n : issue_n) + 1 ))
fi
[[ $number =~ ^[0-9]+$ ]] || { echo "before-pr: --number wants a number, not $number" >&2; exit 2; }
header_max=$(node -e 'console.log(require("./app/tools/versioning.json").headerMax)') \
  || { echo "before-pr: could not read headerMax from app/tools/versioning.json" >&2; exit 2; }
suffix=" (#$number)"
title_max=$(( header_max - ${#suffix} ))
if ! node app/tools/check-commits.mjs --title "$title" --number "$number"; then
  over=$(( ${#title} - title_max ))
  (( over > 0 )) && echo "before-pr: FAIL the title is ${#title} characters, $over over the limit of $title_max for PR #$number ($header_max less \"$suffix\")" >&2
  echo "before-pr: FAIL (the title: Conventional Commits, at most $title_max characters for #$number; nothing else was run)" >&2
  exit 1
fi
# (T1422) a line of run times per gate (not under the tests' stand-ins), and old log folders cleared
history=${GATE_HISTORY:-}
[[ -z $history && -z ${BEFORE_PR_SELFTEST:-} ]] && history=$HOME/.cache/canifishthis/gate-history.tsv
note_run() {  # <mode> <PASS|FAIL> <seconds> <what ran, rc by rc>
  [[ -n $history ]] || return 0
  mkdir -p "$(dirname "$history")" \
    && printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$PWD" "$(git rev-parse --abbrev-ref HEAD)" "$@" >>"$history" \
    || echo "before-pr: WARNING: the run time was not kept in $history" >&2
  # (T1493 step 0) the same run as one JSONL line (tree, rerun, free disk, $TMPDIR): scripts/gate_log.py says its own failure
  # (a test's GATE_HISTORY keeps its gate-log line beside it, never in this machine's log)
  local gl=()
  [[ -n ${GATE_HISTORY:-} && -z ${GATE_LOG+x} ]] && gl=(env "GATE_LOG=$(dirname "$history")/gate-log.jsonl")
  ${gl[@]+"${gl[@]}"} python3 scripts/gate_log.py line --stage "before-pr:$1" --seconds "$3" --result "$2" --detail "$4"
}
find "${TMPDIR:-/tmp}/" -maxdepth 1 -type d -name 'before-pr.*' -mtime +3 -exec rm -rf {} + \
  || echo "before-pr: WARNING: old before-pr.* log folders were not all removed" >&2
# (T1493 step 3, G18) CI is the authority: the PR's checks are the gate, the queue merges only on a green `ci ok`
if (( enqueue && ! outage )); then
  why=$(at_pr_head) || { echo "before-pr: NOT enqueued: $why" >&2; exit 1; }
  "$gh" pr merge "$number" --merge --auto --match-head-commit "$pr_head" \
    || { echo "before-pr: NOT enqueued: gh pr merge #$number failed (above)" >&2; exit 1; }
  note_run enqueue PASS "$((SECONDS - started))" "armed, no local suite"
  echo "before-pr: enqueued #$number at ${pr_head:0:12}: GitHub merges it when ci ok passes (make why-red PR=$number if it turns red)"
  exit 0
fi
docs_rc=0
docs_why=$(python3 scripts/ci_paths.py docs-only 2>&1) || docs_rc=$?
if (( docs_rc == 0 )); then
  logs=$(mktemp -d "${TMPDIR:-/tmp}/before-pr.XXXXXX")
  if [[ -n ${BEFORE_PR_SELFTEST:-} ]]; then
    read -r tick_rc_in docs_rc_in <<<"$BEFORE_PR_SELFTEST"
    tick_cmd=(bash -c "echo selftest tickets; exit $tick_rc_in"); docs_cmd=(bash -c "echo selftest docs tests; exit $docs_rc_in")
  else
    docs_list=$(python3 scripts/ci_paths.py docs-app-tests) && [[ -n ${docs_list// /} ]] \
      || { echo "before-pr: FAIL (docs-only: scripts/ci_paths.py docs-app-tests named no test files; vitest is never run without a list)" >&2; exit 2; }
    read -r -a docs_tests <<<"$docs_list"
    tick_cmd=(node app/tools/check-tickets.mjs); docs_cmd=(pnpm -C app exec vitest run "${docs_tests[@]}")
  fi
  echo "before-pr: docs-only change ($docs_why): the title, check-tickets and the docs tests, not the two suites"
  t0=$SECONDS
  "${tick_cmd[@]}" >"$logs/tickets.log" 2>&1; tick_rc=$?
  "${docs_cmd[@]}" >"$logs/docs-tests.log" 2>&1; docs_tests_rc=$?
  for pair in "tickets:$tick_rc:$logs/tickets.log" "docs tests:$docs_tests_rc:$logs/docs-tests.log"; do
    IFS=: read -r what rc log <<<"$pair"
    if (( rc )); then echo "── $what FAILED (rc=$rc): the last lines of $log"; tail -40 "$log"; fi
  done
  secs=$((SECONDS - t0))
  # W47 reads only the result line, so a stand-in that decided "docs-only" is named there too
  standin=""
  [[ -n ${BEFORE_PR_PATHS+x} ]] && standin+=", stand-in BEFORE_PR_PATHS"
  [[ -n ${BEFORE_PR_BASE+x} ]] && standin+=", stand-in BEFORE_PR_BASE=$BEFORE_PR_BASE"
  if (( tick_rc == 0 && docs_tests_rc == 0 )); then
    rm -rf "$logs"
    note_run docs PASS "$secs" "tickets=0 docs-tests=0"
    passed "before-pr: PASS (docs-only: title ${#title}/$title_max ok, tickets rc=0, docs tests rc=0, $secs s$standin)"
  fi
  note_run docs FAIL "$secs" "tickets=$tick_rc docs-tests=$docs_tests_rc"
  echo "before-pr: FAIL (docs-only: tickets rc=$tick_rc, docs tests rc=$docs_tests_rc, $secs s$standin) — logs: $logs" >&2
  exit 1
fi
echo "before-pr: full gate ($docs_why)"
. scripts/test-env.sh   # PY, test_env_pycache, no_data_markers (CI's "Tests" step, the one home of the markers)
test_env_pycache
markers=$(no_data_markers) || exit 1
here=$(basename "$PWD")
logs=$(mktemp -d "${TMPDIR:-/tmp}/before-pr.XXXXXX")
app_log=$logs/app-suite.log tier_log=$logs/pipeline-tier.log
if [[ -n ${BEFORE_PR_SELFTEST:-} ]]; then
  read -r app_rc tier_rc <<<"$BEFORE_PR_SELFTEST"
  app_cmd=(bash -c "echo selftest app; exit $app_rc"); tier_cmd=(bash -c "echo selftest tier; exit $tier_rc")
else
  # the label names the checkout: heavy.sh refuses a second job with the same label + command (two lanes at once)
  # (T1384) the app suite joins the pool, not lane 2: pinned, it queued behind another gate's while slots sat free
  if [[ -n ${BEFORE_PR_APP_LOCK:-} ]]; then app_env=(env "HEAVY_LOCK=$BEFORE_PR_APP_LOCK"); else app_env=(env -u HEAVY_LOCK); fi
  # (T1493 A item 4) the suite through app/tools/vitest-rpc-rerun.mjs: once more ONLY for vitest's worker RPC timeout with
  # every test passed (G14: a failed test is never rerun), as CI's legs
  app_cmd=("${app_env[@]}" bash scripts/heavy.sh "before-pr-app-$here" 30 -- node app/tools/vitest-rpc-rerun.mjs)
  tier_cmd=(bash scripts/heavy.sh "before-pr-tier-$here" 30 -- bash scripts/pytest-chunked.sh --jobs 3 -- -q -m "$markers")
fi
t0=$SECONDS
# (T1422) THE CHEAP REPO-WIDE GUARDS FIRST (AGENTS 20a): the ones that failed a gate at minute 5-10 (T1416 audit
# section 5). Each is in the suites below too; a red one ends the run here. Under the tests' stand-in they run only as
# BEFORE_PR_SELFTEST_GUARDS="<rc>".
guards=()   # "<name>|<command>"
if [[ -n ${BEFORE_PR_SELFTEST:-} ]]; then
  [[ -n ${BEFORE_PR_SELFTEST_GUARDS:-} ]] && guards=("selftest guard|echo selftest guard; exit $BEFORE_PR_SELFTEST_GUARDS")
else
  guards=(
    "tickets|node app/tools/check-tickets.mjs"
    "boundaries|node app/tools/check-boundaries.mjs"
    "size and ticket tests|pnpm -C app exec vitest run tools/check-size.test.ts tools/check-tickets.test.ts"
    "readmes, source registry, DFO wording|\"$PY\" -m pytest -q -p no:cacheprovider -m \"$markers\" pipeline/tests/test_readmes_name_every_tool.py pipeline/tests/test_source_registry.py pipeline/tests/test_dfo_wording.py"
    "the hook's changed-area steps (T1339: cheap failures before the long tier; heavy.sh, AGENTS 18)|bash scripts/heavy.sh \"before-pr-changed-$here\" 30 -- \"$PY\" scripts/before_push.py --changed --no-tier"
  )
fi
red=()
for g in ${guards[@]+"${guards[@]}"}; do
  name=${g%%|*} s=$SECONDS
  if bash -c "${g#*|}" >"$logs/guard.log" 2>&1; then echo "before-pr: guard ok: $name ($((SECONDS - s)) s)"
  else red+=("$name"); echo "── guard $name FAILED:"; tail -40 "$logs/guard.log"; fi
done
if (( ${#red[@]} )); then
  secs=$((SECONDS - t0))
  note_run full FAIL "$secs" "guards: ${red[*]}"
  echo "before-pr: FAIL (guards: $(IFS=';'; echo "${red[*]}"), $secs s; the suites were not run)" >&2
  exit 1
fi
# (T1422) the tree this run proves: only a clean one, still the same at the end (scripts/gate_proof.py)
proof_on=1; [[ -n ${BEFORE_PR_SELFTEST:-} && -z ${BEFORE_PR_PROOF_DIR:-} ]] && proof_on=0
tree_before=$(python3 scripts/gate_proof.py tree) || tree_before=""
echo "before-pr: the whole app suite and the pipeline no-data tier, at once (logs: $logs)"
"${app_cmd[@]}" >"$app_log" 2>&1 & app_pid=$!
"${tier_cmd[@]}" >"$tier_log" 2>&1 & tier_pid=$!
# a stopped script stops both (their heavy.sh wrappers stop their jobs' process groups)
trap 'kill $app_pid $tier_pid 2>/dev/null; exit 143' INT TERM
wait "$app_pid"; app_rc=$?
wait "$tier_pid"; tier_rc=$?
for pair in "app suite:$app_rc:$app_log" "pipeline tier:$tier_rc:$tier_log"; do
  IFS=: read -r what rc log <<<"$pair"
  if (( rc )); then echo "── $what FAILED (rc=$rc): the last lines of $log"; tail -40 "$log"; fi
done
# (T1339 item 3) the first failing test of each suite and the line that reruns only it, at the top of the FAIL line
first=""
(( tier_rc )) && f=$(python3 scripts/first_failure.py tier "$tier_log") && first+="; first failing in the tier: $f"
(( app_rc )) && f=$(python3 scripts/first_failure.py app "$app_log") && first+="; first failing in the app suite: $f"
secs=$((SECONDS - t0))
if (( app_rc == 0 && tier_rc == 0 )); then
  rm -rf "$logs"
  if (( proof_on )); then
    if [[ -n $tree_before && $(python3 scripts/gate_proof.py tree) == "$tree_before" ]]; then
      python3 scripts/gate_proof.py record "$tree_before" \
        && echo "before-pr: recorded: a push of this tree does not run these tests again"
    else
      echo "before-pr: not recorded for the push: the tree had uncommitted or untracked files, or changed during the run"
    fi
  fi
  note_run full PASS "$secs" "app=0 tier=0"
  passed "before-pr: PASS (title ${#title}/$title_max ok, app suite rc=0, pipeline tier rc=0, $secs s)"
fi
note_run full FAIL "$secs" "app=$app_rc tier=$tier_rc"
echo "before-pr: FAIL (app suite rc=$app_rc, pipeline tier rc=$tier_rc, $secs s$first) — logs: $app_log $tier_log" >&2
exit 1
