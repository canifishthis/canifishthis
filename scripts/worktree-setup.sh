#!/usr/bin/env bash
#
# WORKTREE SETUP (T1112): one command that makes a fresh `git worktree` able to pass the pre-push and commit hooks and
# to read the workers' reports. Run it from INSIDE the worktree, once (a second run changes nothing):
#
#   scripts/worktree-setup.sh
#
# It finds the main checkout (the first entry of `git worktree list`) and then:
#   .venv                              LINKED to the main checkout's (before_push.py, fast-fail.sh, test-env.sh read it)
#   app/workers/feeds/.run-token       LINKED, and .run-token.prod, each only when it exists in the main checkout
#                                      (`python -m pipeline reports` reads them). Never copied, never printed.
#   pnpm -C app install --frozen-lockfile --prefer-offline    (the commit-msg hook needs commitlint)
#   app/apps/mobile/android/app/debug.keystore, .env, cache      LINKED when the main checkout has them (T1493)
#   scripts/front-door.sh clean                                 last: removes merged clean worktrees and old $TMPDIR leftovers
#   git config core.hooksPath .githooks                       (set only when it differs)
#   PIPELINE_PY                        not needed once .venv is linked; if it is set in your shell the line says so
# and prints what it did. It refuses to run in the main checkout and writes nothing in it, except the shared git config's core.hooksPath (worktrees
# share .git/config; written only when it differs; the value `.githooks` resolves per worktree). It otherwise only reads it. A path
# that already exists and is not the right link is left alone and reported (exit 1): no silent fallback (AGENTS W46).
# Each step runs on its own, so one failing step never skips the next; the exit code is 1 when any step failed.
set -uo pipefail

here=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "worktree-setup: not inside a git checkout" >&2; exit 2; }
main=$(git worktree list --porcelain | sed -n 's/^worktree //p;' | head -n 1)
[[ -n $main ]] || { echo "worktree-setup: cannot find the main checkout (git worktree list)" >&2; exit 2; }
if [[ $(git -C "$main" rev-parse --is-bare-repository 2>/dev/null) == true ]]; then
  echo "worktree-setup: no main checkout: $main is a bare repository" >&2
  exit 2
fi
here=$(cd "$here" && pwd -P); main=$(cd "$main" && pwd -P)
if [[ $here == "$main" ]]; then
  echo "worktree-setup: this is the main checkout ($main); run it from inside a worktree (git worktree add ../wt-NAME ...)" >&2
  exit 2
fi
echo "worktree-setup: worktree $here"
echo "worktree-setup: main checkout $main (read only)"
bad=0

link() {   # link <path relative to the checkout> <required: 1|0>
  local rel=$1 required=$2 src=$main/$1 dst=$here/$1
  if [[ ! -e $src ]]; then
    if (( required )); then
      echo "  FAILED  $rel: not in the main checkout ($src); make it there first (scripts/bootstrap.sh makes .venv)" >&2
      bad=1
    else
      echo "  skipped $rel: none in the main checkout"
    fi
    return
  fi
  if [[ -L $dst && $(readlink "$dst") == "$src" ]]; then echo "  already $rel -> main's"; return; fi
  if [[ -e $dst || -L $dst ]]; then
    echo "  FAILED  $rel exists here and is not a link to the main checkout's; left alone (remove it yourself, then rerun)" >&2
    bad=1
    return
  fi
  mkdir -p "$(dirname "$dst")" && ln -s "$src" "$dst" && echo "  linked  $rel -> main's" \
    || { echo "  FAILED  $rel: could not make the link" >&2; bad=1; }
}

link .venv 1
link app/workers/feeds/.run-token 0
link app/workers/feeds/.run-token.prod 0
link app/apps/mobile/android/app/debug.keystore 0   # (T1493) the ONE shared debug key build-apk.sh and the Play precheck read; linked, never copied
link .env 0
link cache 0

if [[ -d $here/.venv/bin && -x $here/.venv/bin/python ]]; then
  if [[ -n ${PIPELINE_PY:-} ]]; then echo "  PIPELINE_PY is set to $PIPELINE_PY (it wins over .venv)"
  else echo "  PIPELINE_PY: not needed; .venv/bin/python runs"; fi
fi

if [[ $(git -C "$here" config --get core.hooksPath) == .githooks ]]; then
  echo "  already core.hooksPath = .githooks"
elif git -C "$here" config core.hooksPath .githooks; then
  echo "  set     core.hooksPath = .githooks (git keeps it in the repository's shared config)"
else
  echo "  FAILED  core.hooksPath" >&2; bad=1
fi

if pnpm -C "$here/app" install --frozen-lockfile --prefer-offline >/dev/null 2>"${TMPDIR:-/tmp}/worktree-setup-pnpm.$$"; then
  echo "  done    pnpm -C app install --frozen-lockfile --prefer-offline"
else
  echo "  FAILED  pnpm -C app install (the commit-msg hook will abort every commit without it):" >&2
  tail -n 5 "${TMPDIR:-/tmp}/worktree-setup-pnpm.$$" >&2; bad=1
fi
rm -f "${TMPDIR:-/tmp}/worktree-setup-pnpm.$$"

want='bash scripts/regen-merge.sh %O %A %B %P'
if [[ $(git -C "$here" config --get merge.regen.driver) == "$want" ]]; then echo "  already merge.regen.driver (generated files are regenerated, not merged)"
elif git -C "$here" config merge.regen.driver "$want" && git -C "$here" config merge.regen.name "regenerate generated files"; then echo "  set     merge.regen.driver (scripts/regen-merge.sh)"
else echo "  FAILED  merge.regen.driver" >&2; bad=1; fi

bash "$here/scripts/front-door.sh" clean | sed 's/^/  /' || echo "  skipped front-door clean (it failed; run make clean)"
if (( bad )); then echo "worktree-setup: NOT ready (see FAILED above)" >&2; exit 1; fi
echo "worktree-setup: ready"
