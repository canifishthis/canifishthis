#!/usr/bin/env bash
#
# The pipeline pytest suite in CHUNKS, one process each (T638). One process for the whole suite grows to ~111 GB (mostly
# compressed: memory_pressure still read 83-86 % free) and macOS kills it; the curation-review files alone grew one chunk
# to 60 GB, so each of them runs in a process of its own. Heavy: run it through scripts/heavy.sh (scripts/test-full.sh does).
#
#   scripts/pytest-chunked.sh [--files N] [--jobs N] [--only REGEX] [--dry-run] [-- <pytest args…>]
#
#   --files N     test files per chunk (default 40); a `test_curation_review*` file, and a file that starts a child
#                 process (below), is always a chunk of its own
#   --jobs N      (T1409) run N chunks at once (default 1, or $PYTEST_CHUNK_JOBS); each chunk's output is held and
#                 printed whole when it ends. A `test_curation_review*` chunk (once 60 GB) still runs with nothing beside
#                 it. The tests already run side by side in CI (pytest-xdist, T1144); heavy.sh still watches the footprint
#   --with-review also the `test_curation_review*` files. Without it they are left out (owner 2026-12-04, T1409: "we dont
#                 need to test curation review app always it is a dev app in background"); fast-fail runs them when a
#                 tools/curation-review file changed, and any --only keeps what it matches (the files were asked for)
#   --only REGEX  only the test files whose path matches (Tier 0 / trying the runner on a few files)
#   --dry-run     print the chunks, run nothing
#   pytest args   passed to every chunk, e.g. `-- -m slow`; with none, each chunk is a plain pytest, the no-data tier
#                 (T1193), and `-- --with-data` is the data tier
#
# A FILE THAT STARTS A CHILD PROCESS RUNS ALONE (T792 B): a child forked from a process where an earlier test file loaded
# pyproj dies between fork and exec (PROJ's after-fork handler closes its cached proj.db through Apple's SQLite logging:
# SIGSEGV; six crash reports, one chain). Spawn does not help (it forks the same way), so such a file never shares a
# process: any file naming `subprocess`, `multiprocessing`, `Popen`, `ProcessPoolExecutor` or `os.fork/system/spawn*/popen`.
#
# Every chunk runs unfiltered (no rtk) with a FRESH PYTHONPYCACHEPREFIX for the whole run (T638 item 3: matcher.py edited
# twice in one second at the same size kept its old .pyc, so a gating run could test old bytecode). Exit 5 from a chunk
# (every test in it deselected) is not a failure. Exits non-zero when any chunk failed, naming each.
set -uo pipefail
cd "$(dirname "$0")/.."
. scripts/test-env.sh   # PY, test_env_pycache (T667 slice 7)
per=40; jobs=${PYTEST_CHUNK_JOBS:-1}; only=""; review=0; dry=0; args=()
while (( $# )); do
  case $1 in
    --files) per=$2; shift 2 ;;
    --jobs) jobs=$2; shift 2 ;;
    --only) only=$2; shift 2 ;;
    --with-review) review=1; shift ;;
    --dry-run) dry=1; shift ;;
    --) shift; args=("$@"); break ;;
    *) echo "pytest-chunked: unknown argument $1 (pytest args go after --)" >&2; exit 2 ;;
  esac
done
[[ $per =~ ^[1-9][0-9]*$ ]] || { echo "pytest-chunked: --files must be a positive number" >&2; exit 2; }
[[ $jobs =~ ^[1-9][0-9]*$ ]] || { echo "pytest-chunked: --jobs must be a positive number" >&2; exit 2; }

# the files pytest.ini's testpaths name, in a fixed order
paths=$("$PY" -c 'import configparser; c = configparser.ConfigParser(); c.read("pytest.ini"); print(c["pytest"]["testpaths"])') \
  || { echo "pytest-chunked: cannot read testpaths from pytest.ini" >&2; exit 1; }
# shellcheck disable=SC2086
files=$(find $paths -name 'test_*.py' -type f | LC_ALL=C sort)
[[ -n $only ]] && files=$(grep -E -- "$only" <<<"$files" || true)
# (T1409) the curation review app's tests only when asked: --with-review, or any --only that matches them
review_out=0
if (( ! review )) && [[ -z $only ]]; then
  review_out=$(grep -c '/test_curation_review' <<<"$files" || true)
  files=$(grep -v '/test_curation_review' <<<"$files" || true)
fi
[[ -n $files ]] || { echo "pytest-chunked: no test files${only:+ match '$only'}" >&2; exit 1; }

chunks=(); cur=(); alone=0
flush() { (( ${#cur[@]} )) && chunks+=("${cur[*]}"); cur=(); }
spawns() { grep -qE 'subprocess|multiprocessing|Popen|ProcessPoolExecutor|os\.(fork|system|spawn[a-z]*|popen)' -- "$1"; }
while IFS= read -r f; do
  if [[ ${f##*/} == test_curation_review* ]]; then chunks+=("$f"); continue; fi
  if spawns "$f"; then chunks+=("$f"); alone=$((alone + 1)); continue; fi
  cur+=("$f"); (( ${#cur[@]} >= per )) && flush
done <<<"$files"
flush
echo "pytest-chunked: $(grep -c . <<<"$files") files in ${#chunks[@]} chunks ($alone alone: they start a child process, T792 B), $jobs at once; pytest ${args[*]+"${args[*]}"}"
(( review_out )) && echo "pytest-chunked: $review_out test_curation_review file(s) left out (a dev app, T1409): --with-review runs them"
if (( dry )); then
  for i in "${!chunks[@]}"; do echo "  chunk $((i + 1)): ${chunks[$i]}"; done
  exit 0
fi

test_env_pycache
# (T1193) no -m and no --with-data: each chunk is a plain pytest, the no-data tier, and prints what it left out; the
# chunks append their counts to one file (the root conftest.py reads TIER_LEFT_OUT_FILE) and the run ends with ONE total
default_tier=1
for a in ${args[@]+"${args[@]}"}; do [[ $a == -m* || $a == --with-data ]] && default_tier=0; done
if (( default_tier )); then
  TIER_LEFT_OUT_FILE=$(mktemp "${TMPDIR:-/tmp}/tier-left-out.XXXXXX"); export TIER_LEFT_OUT_FILE
fi
left_out_total() {
  (( default_tier )) || return 0
  local d s
  read -r d s < <(awk '{d += $1; s += $2} END {print d + 0, s + 0}' "$TIER_LEFT_OUT_FILE"); rm -f "$TIER_LEFT_OUT_FILE"
  local said=()
  (( d )) && said+=("$d data test(s) NOT RUN in all (they need built data): add -- --with-data")
  (( s )) && said+=("$s slow test(s) NOT RUN in all: -- -m slow")
  (( ${#said[@]} )) && { local IFS=';'; echo "pytest-chunked: !!! ${said[*]} !!!"; }
  return 0
}
# THE FOOTPRINT PER CHUNK (T667 slice 7, T638 item 4): each chunk runs under BSD time, and its peak memory footprint (the
# figure macOS kills by, compressed pages included) is printed beside its time, then the five biggest at the end. Where
# there is no BSD time (Linux) it says so instead; nothing is guessed.
peaks=(); tf=$(mktemp "${TMPDIR:-/tmp}/chunk-time.XXXXXX")
# (T1453) each chunk's own pytest temp root, removed when the chunk ends. On pytest's shared default
# (`pytest-of-<user>/`) two sessions ending together both unlink its `pytest-current` link and the second one fails
# its run after every test passed: the pool races itself, and any other pytest on the machine races it too.
# A failed chunk keeps its folder (pytest.ini keeps a failed test's tmp_path) and the run names it at the end.
bt=$(mktemp -d "${TMPDIR:-/tmp}/pytest-chunks.XXXXXX") || { echo "pytest-chunked: cannot make a temp folder under ${TMPDIR:-/tmp}" >&2; exit 1; }
[[ -d $bt ]] || { echo "pytest-chunked: the temp folder '$bt' is not a folder" >&2; exit 1; }
trap 'rm -rf "$bt"' EXIT
[[ $(uname) == Darwin ]] && bsd_time=1 || bsd_time=0
t0=$SECONDS; failed=()
# one chunk, its output on stdout; sets rc and peak
run_chunk() {  # <n> <time file> <files…>
  local n=$1 tfile=$2; shift 2
  if (( bsd_time )); then
    /usr/bin/time -l -o "$tfile" "$PY" -m pytest -q -p no:cacheprovider --basetemp "$bt/$n" ${args[@]+"${args[@]}"} "$@"
    rc=$?
    gb=$(awk '/peak memory footprint/ {printf "%.1f", $1 / 1e9}' "$tfile")
    peak="peak ${gb:-?} GB"
  else
    "$PY" -m pytest -q -p no:cacheprovider --basetemp "$bt/$n" ${args[@]+"${args[@]}"} "$@"
    rc=$?; gb=""; peak="peak not measured (no BSD time)"
  fi
  if (( rc == 0 || rc == 5 )); then rm -rf "$bt/$n"; fi
}
head_line() {  # <n> <files…>
  local n=$1; shift; local cf=("$@")
  echo "── chunk $n/${#chunks[@]} (${#cf[@]} file(s)${cf[1]:+, ${cf[0]##*/} … ${cf[${#cf[@]}-1]##*/}}${cf[1]:-: ${cf[0]##*/}})"
}
end_line() {  # <n> <rc> <seconds> <peak>
  if (( $2 == 0 || $2 == 5 )); then echo "   chunk $1 ok ($3 s, $4)"
  else echo "   chunk $1 FAILED rc=$2 ($3 s, $4)"; failed+=("$1"); fi
}
if (( jobs == 1 )); then
  for i in "${!chunks[@]}"; do
    n=$((i + 1)); s=$SECONDS
    read -r -a cf <<<"${chunks[$i]}"
    head_line "$n" "${cf[@]}"
    run_chunk "$n" "$tf" "${cf[@]}"
    (( bsd_time )) && peaks+=("${gb:-?} chunk $n (${cf[0]##*/}${cf[1]:+ …})")
    end_line "$n" "$rc" $((SECONDS - s)) "$peak"
  done
else
  # (T1409) a pool of $jobs chunks; bash 3.2 has no `wait -n`, so it polls. Each chunk writes <n>.out and <n>.end
  # ("rc seconds gb") under $held; the parent prints a chunk whole when its .end appears, in the order they end.
  held=$(mktemp -d "${TMPDIR:-/tmp}/chunks.XXXXXX")
  # a stopped run (Ctrl-C, heavy.sh) stops its chunks too and leaves no held output behind
  trap 'kill $(jobs -p) 2>/dev/null; rm -rf "$held" "$bt"' EXIT
  trap 'exit 130' INT TERM
  running=(); pids=(); next=0; total=${#chunks[@]}
  alone_chunk() { [[ ${1##*/} == test_curation_review* ]]; }
  reap() {
    local keep=() n
    for n in ${running[@]+"${running[@]}"}; do
      if [[ -f $held/$n.end ]]; then
        read -r rc secs gb <"$held/$n.end"
        read -r -a cf <<<"${chunks[$((n - 1))]}"
        head_line "$n" "${cf[@]}"; cat "$held/$n.out"
        if (( bsd_time )); then peak="peak ${gb:-?} GB"; peaks+=("${gb:-?} chunk $n (${cf[0]##*/}${cf[1]:+ …})")
        else peak="peak not measured (no BSD time)"; fi
        end_line "$n" "$rc" "$secs" "$peak"
      elif ! kill -0 "${pids[$n]}" 2>/dev/null && [[ ! -f $held/$n.end ]]; then
        # its process ended without saying how (killed): a failure, never a wait for ever
        echo "99 0 " >"$held/$n.end"; echo "pytest-chunked: chunk $n's process ended without a result" >>"$held/$n.out"
        keep+=("$n")
      else keep+=("$n"); fi
    done
    running=(${keep[@]+"${keep[@]}"})
  }
  while (( next < total || ${#running[@]} )); do
    reap
    if (( next < total )); then
      read -r -a cf <<<"${chunks[$next]}"
      if alone_chunk "${cf[0]}" && (( ${#running[@]} )); then sleep 1; continue; fi
      if (( ${#running[@]} < jobs )) && ! { (( ${#running[@]} )) && alone_chunk "${chunks[$((running[0] - 1))]}"; }; then
        n=$((next + 1)); next=$n
        ( s=$SECONDS; run_chunk "$n" "$held/$n.time" "${cf[@]}" >"$held/$n.out" 2>&1
          echo "$rc $((SECONDS - s)) ${gb:-}" >"$held/$n.end.tmp"; mv "$held/$n.end.tmp" "$held/$n.end" ) &
        pids[$n]=$!; running+=("$n"); continue
      fi
    fi
    sleep 1
  done
  wait
  rm -rf "$held"; trap - EXIT INT TERM
fi
rm -f "$tf"; trap - EXIT
if (( ${#failed[@]} )); then echo "pytest-chunked: the failed chunks' temp folders are kept: $bt/<chunk>"; else rm -rf "$bt"; fi
echo "pytest-chunked: ${#chunks[@]} chunks in $((SECONDS - t0)) s"
if (( ${#peaks[@]} )); then
  echo "pytest-chunked: biggest peak footprints:"; printf '%s\n' "${peaks[@]}" | sort -rn | head -5 | sed 's/^/  /; s/ chunk/ GB  chunk/'
fi
if (( ${#failed[@]} )); then echo "pytest-chunked: FAILED chunk(s): ${failed[*]}"; left_out_total; exit 1; fi
echo "pytest-chunked: all passed"
left_out_total
