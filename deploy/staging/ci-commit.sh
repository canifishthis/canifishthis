#!/bin/bash
# STAGING ONLY (T1493): which commit does this staging-deploy run put up, and what of it? No secret is read here.
#   TAG=vX.Y.Z-rc.N deploy/staging/ci-commit.sh     an rc tag: the feeds worker and the site
#   TAG= HAND=false deploy/staging/ci-commit.sh     a push to main (GITHUB_SHA): the site only, on the data staging serves
#   TAG= HAND=true  deploy/staging/ci-commit.sh     the same, started by hand: a person's choice, so an rc in test does not hold it
#   … ci-commit.sh still                            asked again by the site job when its turn comes: a hold is now an error (a
#                                                   re-run of failed jobs reuses the first answer, and a release may have started)
# Writes sha=, rc= and deploy= (true / false) to GITHUB_OUTPUT.
# A RELEASE IN PROGRESS KEEPS STAGING: a push to main deploys nothing, and says so,
#   - from the cut (a release/X.Y.Z branch or an rc tag above the newest final tag; the site and the data go up before the
#     rc tag does) to the final tag, or the site being tested would change under the owner;
#   - then until that release is merged back (main's app.json is older than the newest final tag): main's older app would
#     refuse the release's data.
# A release that never shipped (0.12.0) holds nothing once a later version has its final tag. A data-only release
# (release/data-<date>) holds nothing: its branch does not say when it is over, and it raises no minimum app.
# When the hold ends, the next merge deploys (or a run by hand).
set -euo pipefail
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is not set}"
out() { printf 'sha=%s\nrc=%s\ndeploy=%s\n' "$1" "$2" "$3" >> "$GITHUB_OUTPUT"; }
stop() { echo "::error::$1"; exit 1; }

if [[ -n ${TAG:-} ]]; then
  [[ $TAG =~ ^v[0-9]+\.[0-9]+\.[0-9]+-rc\.[0-9]+$ ]] || stop "'$TAG' is not vX.Y.Z-rc.N"
  sha=$(git rev-parse --verify "refs/tags/$TAG^{commit}") || stop "there is no tag $TAG"
  refs=$(git for-each-ref --format='%(refname)' refs/remotes/origin/main 'refs/remotes/origin/release/*')
  for ref in $refs; do
    if git merge-base --is-ancestor "$sha" "$ref"; then echo "$TAG = $sha, on $ref"; out "$sha" true true; exit 0; fi
  done
  stop "$TAG ($sha) is on neither main nor a release/* branch"
fi

sha=$(git rev-parse --verify "${GITHUB_SHA:?GITHUB_SHA is not set}^{commit}")
git merge-base --is-ancestor "$sha" refs/remotes/origin/main || stop "$sha is not on main: without a tag only main is deployed"
[[ ${HAND:?HAND is not set} == true || $HAND == false ]] || stop "HAND is '$HAND', not true or false"
newest() { sort -V | tail -1; }
tags=$(git tag --list 'v*'); branches=$(git for-each-ref --format='%(refname:lstrip=4)' 'refs/remotes/origin/release/*')
final=$(sed -nE 's/^v([0-9]+\.[0-9]+\.[0-9]+)$/\1/p' <<<"$tags" | newest); final=${final:-0.0.0}
started=$({ sed -nE 's/^v([0-9]+\.[0-9]+\.[0-9]+)-rc\.[0-9]+$/\1/p' <<<"$tags"
            sed -nE 's/^([0-9]+\.[0-9]+\.[0-9]+)$/\1/p' <<<"$branches"; } | newest); started=${started:-0.0.0}
app=$(git show "$sha:app/apps/mobile/app.json" | python3 -c 'import json,sys;print(json.load(sys.stdin)["expo"]["version"])')
hold=
if [[ $(printf '%s\n' "$started" "$final" | newest) != "$final" ]]; then hold="$started is being released (no v$started tag yet)"
elif [[ $(printf '%s\n' "$app" "$final" | newest) != "$app" ]]; then hold="$final is not merged back into main (main is app $app)"; fi
if [[ -n $hold && $HAND == false ]]; then
  [[ ${1:-} != still ]] || stop "$hold: staging keeps it, and main at $sha is not deployed"
  echo "::notice::$hold: staging keeps it, and main at $sha is not deployed"
  out "$sha" false false; exit 0
fi
[[ -z $hold ]] || echo "::warning::$hold; started by hand, so main at $sha replaces the staging site anyway"
echo "main at $sha: the site only"
out "$sha" false true
