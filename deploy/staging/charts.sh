#!/bin/bash
# STAGING ONLY (T1910): upload the depth charts' files (`python -m pipeline.bathymetry.chart_files`) to charts/ on staging.
# Once, and again when data/curated/bathymetry/charts.json changes; a release never does it and never removes them.
# Needs the rclone remote `r2:`.   Usage: deploy/staging/charts.sh [--dry-run] [<folder>]
set -euo pipefail
cd "$(dirname "$0")/../.."
source deploy/lib/charts.sh
D=r2:bc-fishing-regulations-staging/charts     # hardcoded: this script must never name a production bucket
DRY=(); IN=
while [[ $# -gt 0 ]]; do
  case $1 in
    --dry-run) DRY=(--dry-run) ;;
    -*) echo "charts: unknown argument $1" >&2; exit 2 ;;
    *) IN=$1 ;;
  esac; shift
done
IN=${IN:-$HOME/data-offgit/bc-depth-charts}
# an unfinished set has no index; a set of another chart list (or one made with --only) is not the app's
.venv/bin/python -m pipeline.bathymetry.chart_files --check --out "$IN"
charts_copy "$IN" "$D" ${DRY[@]+"${DRY[@]}"}
echo "uploaded the depth charts to $D${DRY[*]:+ (dry run: nothing written)}"
