#!/bin/bash
# (T1493 step 4, D3) THE WEB PREVIEW OF A UI PR on STAGING's own Worker (owner 2026-12-09: "use the staging for it"): the site is
# assembled exactly as staging does (deploy/staging/site-all.sh --relink --dry-run: export, SEO relink, site.sh's merge, noindex
# and stamp; its wrangler step is a dry run, nothing is deployed), then uploaded as a VERSION that is NOT deployed, under the
# preview alias pr-<N>. staging.canifishthis.ca keeps serving its deployed version. Never `wrangler deploy` / `versions deploy` here.
#
#   app/tools/testbed/web-preview.sh <pr> [--assemble-only]      prints the preview URL on its last line
#
# The SEO pages and release data are this Mac's (data/release, app/dist/seo built on LATEST by the last staging deploy): a fresh
# worktree is seeded from the main checkout (APFS clones: instant); a SEO build older than LATEST fails site.sh's own check
# (then run deploy/staging/site-all.sh without --relink once). The preview shares staging's R2 bucket binding.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
PR=${1:?usage: web-preview.sh <pr> [--assemble-only]}
cd "$ROOT"
MAIN=$(cd "$(git rev-parse --path-format=absolute --git-common-dir)/.." && pwd -P)
if [[ $MAIN != "$ROOT" ]]; then
  # the link is untracked, so it would block scripts/before_pr.sh: this run removes the one it made, whatever the exit
  [[ -e data/release ]] || { mkdir -p data && ln -s "$MAIN/data/release" data/release; trap 'rm -f data/release' EXIT; echo "[web-preview] data/release linked from $MAIN"; }
  # cp -c clones on macOS (APFS); Linux cp has no -c, so a plain copy there (CI runs this script in a test)
  [[ -d app/dist/seo ]] || { mkdir -p app/dist && { cp -cR "$MAIN/app/dist/seo" app/dist/seo 2>/dev/null || cp -R "$MAIN/app/dist/seo" app/dist/seo; }; echo "[web-preview] app/dist/seo cloned from $MAIN"; }
  [[ -f app/dist/staging-site/index.html ]] || { mkdir -p app/dist/staging-site && cp "$MAIN/app/dist/staging-site/index.html" app/dist/staging-site/index.html; }
fi
deploy/staging/site-all.sh --relink --dry-run
[[ ${2:-} == --assemble-only ]] && { echo "[web-preview] assembled (not uploaded)"; exit 0; }
OUT=$(npx --prefix app wrangler versions upload -c deploy/staging/site.wrangler.toml --preview-alias "pr-$PR" --message "preview of PR $PR ($(git rev-parse --short HEAD))" 2>&1)
echo "$OUT" | grep -v '^npm warn'
URL=$(grep -oE 'https://[A-Za-z0-9.-]+\.workers\.dev' <<<"$OUT" | grep "pr-$PR" | head -1 || true)
# the alias exists only while the Worker's Preview URLs setting is ON (`preview_urls = true` in site.wrangler.toml takes effect at the
# next `wrangler deploy` of staging, or the dashboard toggle: Workers > bc-fishing-regulations-staging > Settings > Domains & Routes)
[[ -n $URL ]] || { echo "web-preview: version uploaded (not deployed) but NO alias URL for pr-$PR: turn on Preview URLs for the Worker (see this script's comment)" >&2; exit 4; }
echo "$URL"
