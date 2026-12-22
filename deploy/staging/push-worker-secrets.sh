#!/bin/bash
# STAGING ONLY (T1493 lane L; owner 2026-12-10: "Yes, staging first"): push the feeds worker's OWN secrets, REPORT_SALT and
# NOTIFY_EMAIL_TO, from the environment to bc-fishing-feeds-staging, on every staging deploy. The workflow's step reads them
# from the GitHub Environment `staging` (its own step in staging-deploy.yml, before feeds.sh; the Mac's `make rc` never runs
# it and keeps the secrets the worker already holds). A missing one stops the step BY NAME, before anything is sent.
# REPORT_SALT must keep its current value (it hashes the reports): the owner pastes it into the Environment; never generate here.
# The values go to `wrangler secret bulk` through a file made under umask 077 and removed on exit; never printed, never in argv.
# Production follows when its deploy moves into CI behind the owner's approval (A7); this script names no production worker.
set -euo pipefail
cd "$(dirname "$0")/../.."
# (owner 2026-12-10) neither secret in the Environment (an absent secret reaches the step as an empty string): the worker already
# holds both; skip the whole push and say so. Exactly one set, or one only blank, is still refused below, by name.
if [[ -z ${REPORT_SALT:-} && -z ${NOTIFY_EMAIL_TO:-} ]]; then
  echo "::warning::REPORT_SALT and NOTIFY_EMAIL_TO are not set in the staging Environment: the staging feeds worker keeps its current values; nothing was pushed"
  exit 0
fi
for name in REPORT_SALT NOTIFY_EMAIL_TO; do
  v=${!name:-}
  [[ -n ${v//[[:space:]]/} ]] || { echo "push-worker-secrets: $name is not set or only blank (the GitHub Environment 'staging' secret of that name): nothing was pushed" >&2; exit 1; }
done
umask 077
F=$(mktemp "${TMPDIR:-/tmp}/worker-secrets.XXXXXX")
trap 'rm -f "$F"' EXIT
python3 -c 'import json, os; print(json.dumps({k: os.environ[k] for k in ("REPORT_SALT", "NOTIFY_EMAIL_TO")}))' > "$F"
npx --prefix app wrangler@4.171.1 secret bulk "$F" -c app/workers/feeds/wrangler.toml > /dev/null \
  || { echo "push-worker-secrets: wrangler secret bulk failed for the staging feeds worker (its error is above)" >&2; exit 1; }
echo "push-worker-secrets: REPORT_SALT and NOTIFY_EMAIL_TO pushed to the staging feeds worker"
