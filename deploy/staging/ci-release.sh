#!/bin/bash
# STAGING ONLY (T1493 step 9). On a CI runner there is no data/release/: rebuild the live staging release's folder from
# staging R2 (its manifest, and release/<r-id>/ as `upload.sh` put it there), set LATEST, and check every file the
# manifest lists is here at its recorded size. Any gap exits 1; nothing is built or guessed. Needs rclone remote `r2:`.
#   deploy/staging/ci-release.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
D=r2:bc-fishing-regulations-staging   # hardcoded: this script never names a production bucket
M=$(mktemp); trap 'rm -f "$M"' EXIT
rclone cat "$D/release/manifest.json" --s3-no-check-bucket > "$M" || { echo "ci-release: cannot read $D/release/manifest.json (rclone, above)" >&2; exit 1; }
REL=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["data_release"])' "$M")
[[ $REL =~ ^r-[0-9a-f]+$ ]] || { echo "ci-release: the manifest's data_release is '$REL', not an r-id" >&2; exit 1; }
mkdir -p "data/release/$REL"
rclone copy "$D/release/$REL" "data/release/$REL" --s3-no-check-bucket --transfers 16
cp "$M" "data/release/$REL/manifest.json"
printf '%s\n' "$REL" > data/release/LATEST
python3 - "data/release/$REL" <<'PY'
import json, os, sys
d = sys.argv[1]
m = json.load(open(os.path.join(d, "manifest.json")))
bad = [f"{k}: {v['url']}" for k, v in m["files"].items()
       if not os.path.exists(os.path.join("data/release", v["url"])) or os.path.getsize(os.path.join("data/release", v["url"])) != v["gz"]]
if bad:
    sys.exit("ci-release: files missing or the wrong size against the manifest:\n  " + "\n  ".join(bad))
print(f"ci-release: {m['data_release']}, {len(m['files'])} files match the manifest")
PY
