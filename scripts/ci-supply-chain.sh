#!/usr/bin/env bash
# (T1493 step 10, lane J) CI's supply-chain checks, each tool pinned by version AND sha256 (tickets/T1493-files/spec-supply-chain.md).
#   scripts/ci-supply-chain.sh lint                     actionlint + zizmor over .github (workflow changes only)
#   scripts/ci-supply-chain.sh secrets <base> <head>    gitleaks over the commits base..head (the hook can be bypassed)
# A download whose sha256 differs from the pin fails; bump the version and both pins together.
set -euo pipefail

ACTIONLINT=1.7.12 ACTIONLINT_SHA=8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
ZIZMOR=1.33.1 ZIZMOR_SHA=3e6a301c7a820a2501915f5a9de8c0486da82bdec7965f068477538a98743d43
GITLEAKS=8.30.1 GITLEAKS_SHA=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb

BIN="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/supply-chain-bin"
mkdir -p "$BIN"

fetch() {  # fetch <url> <sha256> <tarball member>
  local tgz="$BIN/$(basename "$1")"
  curl -fsSL --retry 3 -o "$tgz" "$1"
  echo "$2  $tgz" | sha256sum -c - >/dev/null || { echo "::error::sha256 of $1 differs from the pin"; exit 1; }
  tar -xzf "$tgz" -C "$BIN" "$3"
}

case "${1:-}" in
  lint)
    fetch "https://github.com/rhysd/actionlint/releases/download/v$ACTIONLINT/actionlint_${ACTIONLINT}_linux_amd64.tar.gz" "$ACTIONLINT_SHA" actionlint
    fetch "https://github.com/zizmorcore/zizmor/releases/download/v$ZIZMOR/zizmor-x86_64-unknown-linux-gnu.tar.gz" "$ZIZMOR_SHA" zizmor
    # SC2086 (intended word splitting) and SC2012 (ls in a summary line) are style-level; the spec lists them
    "$BIN/actionlint" -color -ignore 'SC2086' -ignore 'SC2012'
    # offline: no token, no network; the pin test checks the SHAs, zizmor the rest. .github/zizmor.yml holds the ignores
    "$BIN/zizmor" --offline --no-progress --min-severity low .github
    ;;
  secrets)
    fetch "https://github.com/gitleaks/gitleaks/releases/download/v$GITLEAKS/gitleaks_${GITLEAKS}_linux_x64.tar.gz" "$GITLEAKS_SHA" gitleaks
    "$BIN/gitleaks" git --no-banner --redact --log-opts="$2..$3" .
    ;;
  *) echo "usage: $0 lint | secrets <base> <head>" >&2; exit 2 ;;
esac
