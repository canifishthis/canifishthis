#!/bin/bash
# STAGING ONLY (T1493): which commit does this staging-deploy run put up, and what of it? No secret is read here.
#   TAG=vX.Y.Z-rc.N deploy/staging/ci-commit.sh     an rc tag: the feeds worker and the site
#   TAG= HAND=false deploy/staging/ci-commit.sh     a push to main (GITHUB_SHA): the site only, on the data staging serves
#   TAG= HAND=true  deploy/staging/ci-commit.sh     the same, started by hand: a person's choice, so an rc in test does not hold it
# Writes sha=, rc= and deploy= (true / false) to GITHUB_OUTPUT.
# AN RC IN TEST KEEPS STAGING: while the newest rc tag's version has no final tag (nor a later one), a push to main deploys
# nothing and says so, or the site the owner is testing would change under them. An older rc that never shipped (0.12.0)
# holds nothing once a later version has its final tag.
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
tags=$(git tag --list 'v*')
rc=$(grep -E '^v[0-9]+\.[0-9]+\.[0-9]+-rc\.[0-9]+$' <<<"$tags" | sort -V | tail -1) || rc=
final=$(grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' <<<"$tags" | sort -V | tail -1) || final=
if [[ -n $rc && $(printf '%s\n%s\n' "${rc%-rc.*}" "${final:-v0.0.0}" | sort -V | tail -1) != "${final:-v0.0.0}" ]]; then
  if [[ $HAND == false ]]; then
    echo "::notice::$rc is in test (no ${rc%-rc.*} tag yet): staging keeps it, and main at $sha is not deployed"
    out "$sha" false false; exit 0
  fi
  echo "::warning::started by hand: main at $sha replaces $rc, which is in test, on the staging site"
fi
echo "main at $sha: the site only"
out "$sha" false true
