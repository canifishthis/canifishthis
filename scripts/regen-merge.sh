#!/usr/bin/env bash
#
# THE merge=regen DRIVER (T1493 G18; spec: tickets/T1493-files/spec-merge-regen.md). A generated file is never merged by hand:
#   regen-merge.sh <ancestor> <ours> <theirs> <path>   git's driver call (`make setup` installs it): keeps OURS, no conflict
#                                                      markers, and remembers <path> in $(git-dir)/regen-pending
#   regen-merge.sh --apply                             after the merge or rebase: if anything is pending, writes every generated
#                                                      file (python -m pipeline.tools.emit) and says which changed; stages nothing
#   regen-merge.sh --check                             CI's step: fails when any generated file is stale (emit --check)
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
pending="$(git rev-parse --absolute-git-dir)/regen-pending"
py=${PIPELINE_PY:-.venv/bin/python}
case ${1:-} in
  --apply)
    [[ -s $pending ]] || exit 0
    command -v "$py" >/dev/null 2>&1 || { echo "regen-merge: no $py: run make setup (the pending list is kept)" >&2; exit 1; }
    echo "regen-merge: regenerating after the merge of: $(sort -u "$pending" | tr '\n' ' ')"
    "$py" -m pipeline.tools.emit || { echo "regen-merge: the generator failed (above); the pending list is kept" >&2; exit 1; }
    rm -f "$pending"
    git status --short -- $(git ls-files '*.generated.*' app/fixtures NOTICE data/LICENSE-ODbL.md) | sed 's/^/  changed /'
    echo "regen-merge: done; review the files above and commit them" ;;
  --check) exec "$py" -m pipeline.tools.emit --check ;;
  -*) echo "usage: regen-merge.sh <ancestor> <ours> <theirs> <path> | --apply | --check" >&2; exit 2 ;;
  *) [[ $# -eq 4 ]] || { echo "regen-merge: the driver is called with %O %A %B %P" >&2; exit 2; }
     printf '%s\n' "$4" >>"$pending"; exit 0 ;;   # %A stays as it is: ours
esac
