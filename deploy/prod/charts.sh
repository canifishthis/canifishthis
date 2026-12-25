#!/bin/bash
# PRODUCTION: THE OWNER RUNS THIS (T1910; agents never touch prod). Copies the depth charts staging serves (charts/) to
# production, server side, index last. Run it before the first release whose app shows them, and after staging's changed.
#   CONFIRM_PROD=canifishthis.ca deploy/prod/charts.sh [--dry-run]
#   deploy/prod/charts.sh --bucket <a non-production bucket> [--dry-run]     (a rehearsal: no confirmation needed)
set -euo pipefail
cd "$(dirname "$0")/../.."
source deploy/lib/bucket.sh
source deploy/lib/charts.sh
PROD_BUCKET=bc-fishing-regulations
STAGING_BUCKET=bc-fishing-regulations-staging
BUCKET=$PROD_BUCKET; DRY=()
while [[ $# -gt 0 ]]; do
  case $1 in
    --dry-run) DRY=(--dry-run) ;;
    --bucket) BUCKET=$(bucket_name "${2:?--bucket needs a name}") || exit 2; shift ;;
    *) echo "charts (prod): unknown argument $1" >&2; exit 2 ;;
  esac; shift
done
if [[ $BUCKET == "$PROD_BUCKET" && "${CONFIRM_PROD:-}" != canifishthis.ca ]]; then
  echo "charts (prod): set CONFIRM_PROD=canifishthis.ca to write $PROD_BUCKET (or --bucket <other> to rehearse)" >&2; exit 2
fi
[[ $BUCKET != "$STAGING_BUCKET" ]] || { echo "charts (prod): staging is the source, not the target" >&2; exit 2; }
charts_copy "r2:$STAGING_BUCKET/charts" "r2:$BUCKET/charts" ${DRY[@]+"${DRY[@]}"}
echo "copied the depth charts to r2:$BUCKET/charts${DRY[*]:+ (dry run: nothing written)}"
