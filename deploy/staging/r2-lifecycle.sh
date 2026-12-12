#!/bin/bash
# (T1493) THE 14-DAY EXPIRY OF pr-shots/ in the STAGING R2 bucket (phone-shot and web-preview put PNGs and mp4 there per PR):
# an R2 object-lifecycle rule, prefix pr-shots/, expire after 14 days. R2 deletes the objects itself; nothing here runs on a schedule.
#   deploy/staging/r2-lifecycle.sh             print what is set now and the command it would run (changes nothing)
#   deploy/staging/r2-lifecycle.sh --apply     add the rule if it is not there yet (idempotent); needs `wrangler login` or CLOUDFLARE_API_TOKEN
# STAGING ONLY: the bucket name is hardcoded and BUCKET= is refused for any other name. Production is bc-fishing-regulations: never here.
set -euo pipefail
cd "$(dirname "$0")/../.."
BUCKET=bc-fishing-regulations-staging
[[ ${BUCKET_OVERRIDE:-$BUCKET} == "$BUCKET" ]] || { echo "r2-lifecycle: staging bucket only ($BUCKET)" >&2; exit 2; }
RULE=pr-shots-14d
PREFIX=pr-shots/
DAYS=14
wr() { if [[ -n ${WRANGLER:-} ]]; then "$WRANGLER" "$@"; else npx --prefix app wrangler "$@" 2>&1 | grep -v '^npm warn'; fi; }
cmd=(r2 bucket lifecycle add "$BUCKET" "$RULE" "$PREFIX" --expire-days "$DAYS" -y)
cur=$(wr r2 bucket lifecycle list "$BUCKET") || { echo "r2-lifecycle: could not read the rules of $BUCKET (login?)" >&2; exit 1; }
echo "$cur"
if grep -q "$RULE" <<<"$cur"; then echo "r2-lifecycle: rule $RULE is already on $BUCKET"; exit 0; fi
if [[ ${1:-} != --apply ]]; then
  echo "r2-lifecycle: not set. Would run: npx --prefix app wrangler ${cmd[*]}   (re-run with --apply)"; exit 0
fi
wr "${cmd[@]}"
echo "r2-lifecycle: set $RULE ($PREFIX, expire $DAYS days) on $BUCKET"
