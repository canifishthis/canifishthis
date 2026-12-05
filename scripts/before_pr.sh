#!/usr/bin/env bash
#
# BEFORE THE PULL REQUEST (T1041, owner 2026-11-23 "Both"): the two suites the pre-push hook leaves to the PR, once,
# before the PR is opened (and before a push that updates it after a change of substance):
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
# BEFORE_PR_SELFTEST="<app rc> <tier rc>" stands the two suites in for exits of those codes (pipeline/tests/
# test_before_pr.py proves the verdict line with it; nothing else sets it).
set -uo pipefail
cd "$(dirname "$0")/.."
title="" number=""
while (( $# )); do
  case $1 in
    --title) title=${2:-}; shift $(( $# > 1 ? 2 : 1 )) ;;
    --number) number=${2:-}; shift $(( $# > 1 ? 2 : 1 )) ;;
    *) echo "before-pr: unknown argument $1 (usage: before_pr.sh --title \"<the PR title>\" [--number N])" >&2; exit 2 ;;
  esac
done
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
    echo "before-pr: PASS (docs-only: title ${#title}/$title_max ok, tickets rc=0, docs tests rc=0, $secs s$standin)"
    exit 0
  fi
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
  app_cmd=("${app_env[@]}" bash scripts/heavy.sh "before-pr-app-$here" 30 -- pnpm -C app exec vitest run)
  tier_cmd=(bash scripts/heavy.sh "before-pr-tier-$here" 30 -- bash scripts/pytest-chunked.sh --jobs 3 -- -q -m "$markers")
fi
t0=$SECONDS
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
secs=$((SECONDS - t0))
if (( app_rc == 0 && tier_rc == 0 )); then
  rm -rf "$logs"
  echo "before-pr: PASS (title ${#title}/$title_max ok, app suite rc=0, pipeline tier rc=0, $secs s)"
  exit 0
fi
echo "before-pr: FAIL (app suite rc=$app_rc, pipeline tier rc=$tier_rc, $secs s) — logs: $app_log $tier_log" >&2
exit 1
