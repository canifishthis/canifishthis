#!/usr/bin/env bash
#
# THE FRONT DOOR (T1493 step 5): what the Makefile's lane verbs run. Each prints what it did and the next command.
#
#   front-door.sh setup                 main checkout: bootstrap.sh --setup-only; a worktree: scripts/worktree-setup.sh
#   front-door.sh lane NAME TICKET      a worktree from origin/main, set up; refuses at 20 worktrees
#   front-door.sh lanes                 every open lane (worktree or PR), its PR and files, and the files two share
#   front-door.sh sync                  fetch, rebase on origin/main (clean tree only), regenerate, then `make check`
#   front-door.sh pr [BASE]             push, open the PR (or reuse it), then scripts/before_pr.sh --enqueue
#   front-door.sh why-red PR            the failing checks of a PR, from gh (spec: tickets/T1493-files/spec-why-red.md)
#   front-door.sh clean                 vitest workers whose parent died, merged clean worktrees nothing runs in, and $TMPDIR
#                                       leftovers over 24 h (DRY=1: only list them)
#   front-door.sh doctor                disk, $TMPDIR, worktrees, memory: warns, changes nothing
#
# Never removes a worktree with uncommitted or untracked work, the main checkout or the one it runs in (AGENTS 6, 18).
# macOS bash 3.2 safe.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 2
here=$(pwd -P)
main=$(git worktree list --porcelain | sed -n 's/^worktree //p' | head -n 1)
main=$(cd "$main" 2>/dev/null && pwd -P) || { echo "front-door: cannot find the main checkout" >&2; exit 2; }
CAP=${WORKTREE_CAP:-20}
tmp=${TMPDIR:-/tmp}; tmp=${tmp%/}
next() { echo "next: $*"; }
die() { echo "front-door: $*" >&2; exit "${2:-1}"; }
need_gh() { command -v gh >/dev/null 2>&1 || die "no gh (brew install gh; gh auth login)" 2; }
worktrees() { git worktree list --porcelain | sed -n 's/^worktree //p'; }   # path per line, the main checkout first
branch_of() { git -C "$1" symbolic-ref --short -q HEAD; }

cmd_setup() {
  if [[ $here == "$main" ]]; then
    command -v "${PYTHON:-python3.13}" >/dev/null 2>&1 || die "no ${PYTHON:-python3.13}: brew install python@3.13, or PYTHON=/path/to/python3.13 make setup" 1
    bash scripts/bootstrap.sh --setup-only || exit 1
    next "make lane NAME=<what> TICKET=Tnnn   (a worktree to work in; the main checkout stays clean)"
  else
    bash scripts/worktree-setup.sh || exit 1
    next "edit, then make check"
  fi
}

cmd_lane() {
  local name=${1:-} ticket=${2:-}
  [[ -n $name && $ticket =~ ^T[0-9]+[a-z]?$ ]] || die "usage: make lane NAME=<short-name> TICKET=Tnnn" 2
  [[ $name =~ ^[a-z0-9][a-z0-9-]*$ ]] || die "NAME is lower-case letters, digits and dashes: $name" 2
  local n; n=$(worktrees | wc -l | tr -d ' ')
  (( n - 1 < CAP )) || die "$((n - 1)) worktrees already (cap $CAP): make clean, or remove one you are done with" 1
  git fetch -q origin main || die "git fetch origin failed" 1
  local dir branch
  dir="$(dirname "$main")/wt-$(echo "$ticket" | tr 'A-Z' 'a-z')-$name"; branch=${BRANCH:-chore/$ticket-$name}
  [[ ! -e $dir ]] || die "$dir exists" 1
  git show-ref --verify -q "refs/heads/$branch" && die "branch $branch exists (BRANCH=other to name another)" 1
  git worktree add -q -b "$branch" "$dir" origin/main || exit 1
  echo "lane: worktree $dir on $branch (from origin/main $(git rev-parse --short origin/main))"
  (cd "$dir" && bash scripts/worktree-setup.sh) || die "worktree-setup failed in $dir (above): fix, rerun scripts/worktree-setup.sh there" 1
  warn_overlap "$dir" "$ticket"
  echo "lane: claim the number if it is new: node app/tools/ledger.mjs --claim   (in $dir)"
  next "cd $dir  (work there; make check; make pr)"
}

# the files an open PR already changes that this ticket's file names (a warning, never a stop)
warn_overlap() {  # <worktree> <ticket>
  command -v gh >/dev/null 2>&1 || return 0
  local tf; tf=$(ls "$1"/tickets/"$2"-*.md 2>/dev/null | head -n 1); [[ -n $tf ]] || return 0
  local named; named=$(grep -oE '[A-Za-z0-9_./-]+\.(py|mjs|ts|tsx|sh|yml|json|md)' "$tf" | sort -u | while read -r f; do [[ -f $1/$f ]] && echo "$f"; done)
  [[ -n $named ]] || return 0
  local pr_files; pr_files=$(gh pr list --state open --json number,files --jq '.[] | .number as $n | .files[].path | "\(.)\t#\($n)"' 2>/dev/null) || return 0
  echo "$named" | while read -r f; do echo "$pr_files" | awk -F'\t' -v f="$f" '$1 == f {print "lane: WARNING " f " is already changed by open PR " $2}'; done | sort -u
}

cmd_lanes() {
  need_gh
  git fetch -q origin main 2>/dev/null
  local rows="" w b
  for w in $(worktrees | tail -n +2); do
    b=$(branch_of "$w") || continue
    git diff --name-only "origin/main...$b" 2>/dev/null | sed "s|\$|\t$b|"
  done > "$tmp/lanes.$$"
  gh pr list --state open --json number,headRefName,files --jq '.[] | .files[].path as $p | "\($p)\t\(.headRefName)"' 2>/dev/null >> "$tmp/lanes.$$"
  local prs; prs=$(gh pr list --state open --json number,headRefName --jq '.[] | "\(.headRefName)\t#\(.number)"' 2>/dev/null)
  echo "open lanes (branch, PR, files changed against origin/main):"
  sort -u "$tmp/lanes.$$" | awk -F'\t' '{n[$2]++} END {for (b in n) print b "\t" n[b]}' | sort | while IFS=$'\t' read -r b c; do
    printf '  %-44s %-6s %s files\n' "$b" "$(echo "$prs" | awk -F'\t' -v b="$b" '$1 == b {print $2}')" "$c"
  done
  local shared; shared=$(sort -u "$tmp/lanes.$$" | awk -F'\t' '{l[$1] = l[$1] (l[$1] ? ", " : "") $2; n[$1]++} END {for (f in n) if (n[f] > 1) print "  " f ": " l[f]}' | sort)
  rm -f "$tmp/lanes.$$"
  if [[ -n $shared ]]; then echo "files two lanes change (a conflict waiting):"; echo "$shared"; else echo "no file is changed by two lanes"; fi
  next "make lane NAME=<what> TICKET=Tnnn   (or: make doctor)"
}

cmd_sync() {
  [[ -z $(git status --porcelain) ]] || die "uncommitted work: commit it first (nothing was changed)" 1
  git fetch -q origin main || die "git fetch origin failed" 1
  git rebase origin/main || die "the rebase stopped: fix the files it names, git rebase --continue, then make sync" 1
  [[ -f scripts/regen-merge.sh ]] && bash scripts/regen-merge.sh --apply
  echo "sync: on origin/main $(git rev-parse --short origin/main); $(git rev-list --count origin/main..HEAD) commit(s) of yours on top"
  make --no-print-directory check ARGS="--changed" || die "make check failed (above)" 1
  next "make pr"
}

cmd_pr() {
  need_gh
  local branch base pr; branch=$(branch_of .) || die "no branch (detached HEAD)" 1
  [[ $branch != main ]] || die "on main: never push it (W47); make lane NAME=.. TICKET=.. first" 1
  [[ -z $(git status --porcelain) ]] || die "uncommitted work: commit it first (a commit hook checks the message)" 1
  pr=$(gh pr view --json number,baseRefName,state --jq '"\(.number) \(.baseRefName) \(.state)"' 2>/dev/null)
  local state=${pr##* }; pr=${pr% *}
  # (T1715) gh names the branch's last pull request when none is open: a merged or closed one takes no more commits
  if [[ -n $pr && $state != OPEN ]]; then echo "pr: PR #${pr%% *} is $state already: a new one is opened"; base=${pr#* }; pr=; fi
  if [[ -n $pr ]]; then base=${pr#* }; echo "pr: PR #${pr%% *} exists (base $base)"
  else base=${1:-${base:-main}}; fi
  [[ $base == main || $base == release/* ]] || die "BASE is main or release/<x.y>, not $base" 2
  git push -u origin HEAD || die "push failed (the pre-push hook or the remote said why, above)" 1
  if [[ -z $pr ]]; then
    local title; title=${TITLE:-$(git log -1 --format=%s)}
    gh pr create --base "$base" --head "$branch" --title "$title" --body "${BODY:-$title}" || die "gh pr create failed (above)" 1
  fi
  echo "pr: base $base; the gate and the merge-queue arming run next (before_pr.sh --enqueue; G7 keeps the release branch's checks there)"
  bash scripts/before_pr.sh --enqueue || die "before_pr.sh did not enqueue (its last line says why); fix, push, make pr" 1
  next "make why-red PR=<n> if CI turns red; otherwise the queue merges it, then make clean"
}

cmd_why_red() {
  need_gh
  local n=${1:-}; [[ $n =~ ^[0-9]+$ ]] || die "usage: make why-red PR=<number>" 2
  local fails; fails=$(gh pr checks "$n" --json name,state,link,workflow --jq '.[] | select(.state=="FAILURE" or .state=="CANCELLED" or .state=="TIMED_OUT") | [.name,.state,.link,.workflow] | @tsv') \
    || die "gh could not read PR #$n's checks" 2
  local head; head=$(gh pr view "$n" --json headRefOid --jq '.headRefOid[0:7]' 2>/dev/null)
  if [[ -z $fails ]]; then
    local qrun; qrun=$(gh run list --event merge_group --limit 30 --json databaseId,headBranch,conclusion --jq ".[] | select((.headBranch|test(\"/pr-$n-\")) and .conclusion==\"failure\") | .databaseId" | head -n 1)
    [[ -n $qrun ]] || { echo "why-red #$n: no failing check and no failed merge-queue run (head $head)"; return 0; }
    fails="merge queue\tFAILURE\thttps://github.com/$(gh repo view --json nameWithOwner --jq .nameWithOwner)/actions/runs/$qrun\tmerge queue"
    fails=$(printf '%b' "$fails")
  fi
  echo "why-red #$n: $(echo "$fails" | wc -l | tr -d ' ') failing check(s); head $head"
  echo "$fails" | while IFS=$'\t' read -r name state link wf; do
    local run=${link##*/runs/}; run=${run%%/*}
    echo "$name ($state): $link"
    [[ $run =~ ^[0-9]+$ ]] || continue
    gh run view "$run" --json jobs --jq '.jobs[] | select(.conclusion=="failure") | "  job \(.name): step \"\([.steps[] | select(.conclusion=="failure")][0].name)\" failed"' 2>/dev/null
    local log; log=$(gh run view "$run" --log-failed 2>/dev/null | sed -E 's/^[^\t]*\t[^\t]*\t//')
    { echo "$log" | grep -E 'FAIL|✗|Error|error TS|AssertionError|Timeout|not ok' | head -n 12; echo "$log" | tail -n 5; } | awk '!s[$0]++' | cut -c1-200 | sed 's/^/    /'
    case $wf in
      *app*) echo "  run locally: make test-app ARGS=\"<the failing file above>\"" ;;
      *pipeline*) echo "  run locally: make test-py ARGS=\"<the failing file above>\"" ;;
      *docs*) echo "  run locally: node app/tools/check-tickets.mjs" ;;
    esac
  done
  next "fix, git commit, git push, then make pr again (it re-arms the queue)"
}

# "<pid>TAB<folder>" for every process of this user. This script has a folder itself, so an empty answer means "cannot tell".
cwds() { lsof -w -a -d cwd -u "$(id -u)" -Fpn 2>/dev/null | awk '/^p/ {p = substr($0, 2)} /^n/ {print p "\t" substr($0, 2)}'; }

# LEFTOVER TEST WORKERS: a `node (vitest N)` whose parent died (its parent is now pid 1) has nobody to stop it or read its
# result; one used a whole core for 6 days after its worktree was removed (2026-12-15 to 12-21). Only those, and only in a
# folder of this repo or one that is gone: a running suite's workers have a living parent, and nothing else is matched.
strays() {  # <cwds output>: "<pid>TAB<folder>" of each
  local pid dir w
  ps -axo pid=,ppid=,uid=,command= | awk -v u="$(id -u)" '$2 == 1 && $3 == u && $4 == "node" && $5 == "(vitest" && $6 ~ /^[0-9]+\)/ {print $1}' \
    | while read -r pid; do
        dir=$(awk -F'\t' -v p="$pid" '$1 == p {print $2; exit}' <<<"$1"); [[ -n $dir ]] || continue
        if [[ ! -d $dir ]]; then printf '%s\t%s (gone)\n' "$pid" "$dir"; continue; fi
        while read -r w; do
          [[ $dir == "$w" || $dir == "$w"/* ]] && { printf '%s\t%s\n' "$pid" "$dir"; break; }
        done < <(worktrees)
      done
}

stop_strays() {  # <dry> <cwds output>
  local pid dir n=0
  while IFS=$'\t' read -r pid dir; do
    [[ -n $pid ]] || continue
    if (( $1 )); then echo "  would stop leftover test worker $pid ($dir)"; continue; fi
    kill -TERM "$pid" 2>/dev/null
    for _ in 1 2 3 4 5 6; do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
    kill -0 "$pid" 2>/dev/null && kill -KILL "$pid" 2>/dev/null
    echo "  stopped leftover test worker $pid ($dir)"; n=$((n + 1))
  done < <(strays "$2")
  echo "clean: $n leftover test worker(s) stopped"
}

cmd_clean() {
  local dry=${DRY:-0} removed=0 kept=0 w b tip merged where busy
  where=$(cwds)
  if [[ -n $where ]]; then stop_strays "$dry" "$where"; (( dry )) || where=$(cwds)
  else echo "clean: WARNING: lsof does not say which folders are in use: no leftover worker stopped, no worktree removed"; fi
  git fetch -q origin main 2>/dev/null
  for w in $(worktrees | tail -n +2); do
    w=$(cd "$w" 2>/dev/null && pwd -P) || continue
    [[ $w != "$here" ]] || continue
    b=$(branch_of "$w") || { echo "  keep $w (detached HEAD)"; kept=$((kept + 1)); continue; }
    tip=$(git rev-parse "$b")
    # merged = a merged PR whose head is exactly this branch's tip (an ancestor of main is not proof: a fresh lane is one)
    merged=0
    command -v gh >/dev/null 2>&1 && gh pr list --state merged --head "$b" --json headRefOid --jq '.[].headRefOid' 2>/dev/null | grep -qx "$tip" && merged=1
    if (( ! merged )); then echo "  keep $w ($b: not merged)"; kept=$((kept + 1)); continue; fi
    if [[ -n $(git -C "$w" status --porcelain) ]]; then echo "  keep $w ($b merged, but it holds uncommitted or untracked work)"; kept=$((kept + 1)); continue; fi
    if [[ -z $where ]]; then echo "  keep $w ($b merged, but whether something runs in it is unknown)"; kept=$((kept + 1)); continue; fi
    busy=$(awk -F'\t' -v w="$w" '$2 == w || index($2, w "/") == 1 {print $1}' <<<"$where" | head -n 3 | tr '\n' ' ')
    if [[ -n $busy ]]; then echo "  keep $w ($b merged, but a process runs in it: pid ${busy% })"; kept=$((kept + 1)); continue; fi
    if (( dry )); then echo "  would remove $w ($b)"; continue; fi
    git worktree remove "$w" && git branch -q -D "$b" && { echo "  removed $w and branch $b"; removed=$((removed + 1)); }
  done
  echo "clean: $removed merged worktree(s) removed, $kept kept ($(( $(worktrees | wc -l) - 1 )) now; cap $CAP)"
  [[ -n $tmp && $tmp != / ]] || die "TMPDIR is empty or /: not cleaning it" 1
  count=$(find "$tmp" -maxdepth 1 -mmin +1440 \( -name 'scoped_dir*' -o -name 'before-pr.*' -o -name 'release-open-*' -o -name 'pytest-of-*' \) | wc -l | tr -d ' ')
  if (( dry )); then echo "clean: would remove $count entries over 24 h in $tmp"
  else
    find "$tmp" -maxdepth 1 -mmin +1440 \( -name 'scoped_dir*' -o -name 'before-pr.*' -o -name 'release-open-*' -o -name 'pytest-of-*' \) -exec rm -rf {} + 2>/dev/null
    echo "clean: removed $count entries over 24 h (scoped_dir*, before-pr.*, release-open-*, pytest-of-*) from $tmp"
  fi
  next "make doctor"
}

cmd_doctor() {
  local warn=0 pct n kb gb
  pct=$(df -k "$here" | awk 'NR==2 {gsub("%","",$5); print $5}')
  echo "disk: ${pct}% used, $(df -h "$here" | awk 'NR==2 {print $4}') free"
  (( pct < 85 )) || { echo "  WARNING: over 85% used: make clean, then remove worktrees you are done with"; warn=1; }
  n=$(find "$tmp" -maxdepth 1 | wc -l | tr -d ' '); kb=$(du -sk "$tmp" 2>/dev/null | cut -f1); gb=$(( ${kb:-0} / 1048576 ))
  echo "\$TMPDIR: $n entries, ${gb} GB ($tmp)"
  (( gb < 20 && n < 20000 )) || { echo "  WARNING: test leftovers: make clean"; warn=1; }
  n=$(( $(worktrees | wc -l) - 1 )); echo "worktrees: $n (cap $CAP)"
  (( n <= CAP )) || { echo "  WARNING: over the cap: make clean"; warn=1; }
  n=$(strays "$(cwds)" | grep -c .); echo "leftover test workers: $n"
  (( n == 0 )) || { echo "  WARNING: vitest workers whose parent died are still running: make clean"; warn=1; }
  if command -v memory_pressure >/dev/null 2>&1; then
    local free; free=$(memory_pressure | awk -F': ' '/free percentage/ {gsub("%","",$2); print $2}')
    echo "memory: ${free}% free"; (( ${free:-100} >= 15 )) || { echo "  WARNING: under 15% free: heavy jobs will queue (heavy.sh)"; warn=1; }
  else echo "memory: no memory_pressure here (macOS only)"; fi
  (( warn )) && next "make clean" || next "all clear: make lane NAME=<what> TICKET=Tnnn"
}

verb=${1:-}; shift || true
case $verb in
  setup) cmd_setup ;; lane) cmd_lane "$@" ;; lanes) cmd_lanes ;; sync) cmd_sync ;; pr) cmd_pr "$@" ;;
  why-red) cmd_why_red "$@" ;; clean) cmd_clean ;; doctor) cmd_doctor ;;
  *) die "usage: front-door.sh setup|lane NAME TICKET|lanes|sync|pr [BASE]|why-red PR|clean|doctor" 2 ;;
esac
