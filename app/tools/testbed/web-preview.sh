#!/bin/bash
# (T1493 step 4, D3) THE WEB PREVIEW OF A UI PR: the Expo web export built for STAGING data (EXPO_PUBLIC_APP_ENV=staging, as
# deploy/staging/site-all.sh builds it) deployed as branch `pr-<N>` of the Cloudflare Pages project `canifishthis-preview`:
#   https://pr-<N>.canifishthis-preview.pages.dev     (the app only: no SEO pages, no worker; reads staging data)
#
#   app/tools/testbed/web-preview.sh <pr> [--export-only]
#
# Needs, once (the owner's): the Pages project (`wrangler pages project create canifishthis-preview --production-branch main`)
# and CLOUDFLARE_API_TOKEN (Pages: Edit) + CLOUDFLARE_ACCOUNT_ID in the environment (a GitHub secret in CI, lane A's workflow
# snippet in tickets/T1493-files/lane-d.md). Never production: the project and the data origin are staging's.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
PR=${1:?usage: web-preview.sh <pr> [--export-only]}
cd "$ROOT"
echo "[web-preview] export (staging data)"
pnpm -C app/apps/mobile export:web:staging >/dev/null
[[ -f app/dist/web-staging/index.html ]] || { echo "web-preview: the export has no index.html" >&2; exit 1; }
if [[ ${2:-} == --export-only ]]; then echo "[web-preview] exported to app/dist/web-staging (not deployed)"; exit 0; fi
: "${CLOUDFLARE_API_TOKEN:?web-preview: CLOUDFLARE_API_TOKEN is not set}"
npx --prefix app wrangler pages deploy app/dist/web-staging --project-name canifishthis-preview --branch "pr-$PR" --commit-dirty=true
echo "[web-preview] https://pr-$PR.canifishthis-preview.pages.dev"
