#!/bin/sh
# (T1493 G18) AFTER A MERGE OR REBASE: write the generated files the merge=regen driver deferred (scripts/regen-merge.sh --apply;
# spec: tickets/T1493-files/spec-merge-regen.md). A no-op when nothing is pending. Stages nothing. Always exits 0: a hook that
# fails would block nothing but nag; a failed regeneration keeps the pending list and says so.
root=$(git rev-parse --show-toplevel) || exit 0
[ -f "$root/scripts/regen-merge.sh" ] || exit 0
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)
cd "$root" || exit 0
bash scripts/regen-merge.sh --apply || echo "$1: the generated files were not regenerated (see above): bash scripts/regen-merge.sh --apply" >&2
exit 0
