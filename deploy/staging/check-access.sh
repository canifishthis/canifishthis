#!/bin/bash
# STAGING ONLY (T1493): does the Cloudflare token reach what the deploy needs? Asked first, in seconds: a refused token was
# found only by feeds.sh's `secret list`, after the whole setup, on all six runs of 2026-12.
#   deploy/staging/check-access.sh site [feeds]
# Reads only, with the calls the deploy itself starts with. It proves the token may READ these; that it may also write them is
# proved by the deploy alone. The token goes to curl on stdin (never argv), and only Cloudflare's own error words are printed.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN is not set}" "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID is not set}"
(( $# )) || { echo "check-access: say what is deployed: site, feeds or both" >&2; exit 2; }
value() {   # <key> <toml>: the first `key = "value"`; a file without one stops the run
  local v; v=$(sed -n "s/^$1 = \"\(.*\)\"/\1/p" "$2" | head -1)
  [[ -n $v ]] || { echo "check-access: $2 names no $1" >&2; exit 1; }
  printf '%s' "$v"
}
BODY=$(mktemp); trap 'rm -f "$BODY"' EXIT
bad=0
ask() {   # <what, in words> <path under the account>
  local code
  code=$(printf 'header = "Authorization: Bearer %s"\n' "$CLOUDFLARE_API_TOKEN" | curl -sS --max-time 30 -K - -o "$BODY" -w '%{http_code}' \
    "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/$2") || { echo "::error::check-access: no answer from Cloudflare for $1 (curl, above)"; bad=1; return; }
  if [[ $code == 200 ]]; then echo "check-access: ok: $1"; return; fi
  echo "::error::check-access: the Cloudflare token cannot read $1: HTTP $code $(python3 -c '
import json, sys
try: print("; ".join("%s (code %s)" % (e.get("message"), e.get("code")) for e in json.load(open(sys.argv[1]))["errors"]))
except (ValueError, KeyError, TypeError, AttributeError): print("(no error list in the answer)")' "$BODY")"
  bad=1
}
for what in "$@"; do
  case "$what" in
    site)
      name=$(value name deploy/staging/site.wrangler.toml)
      ask "the site worker $name" "workers/scripts/$name/settings"
      ask "the web address of $name" "workers/domains/records?page=0&per_page=5&service=$name&environment=production" ;;
    feeds)
      name=$(value name app/workers/feeds/wrangler.toml); bucket=$(value BACKUP_BUCKET_NAME app/workers/feeds/wrangler.toml)
      ask "the secret names of the feeds worker $name" "workers/scripts/$name/secrets"
      ask "the expiry rules of the backup bucket $bucket" "r2/buckets/$bucket/lifecycle" ;;
    *) echo "check-access: '$what' is not site or feeds" >&2; exit 2 ;;
  esac
done
if (( bad )); then
  echo "check-access: nothing was deployed. Replace CLOUDFLARE_API_TOKEN in the GitHub Environment 'staging' (docs/runbooks/secrets.md)" >&2
  exit 1
fi
