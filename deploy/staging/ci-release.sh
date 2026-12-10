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
import gzip, hashlib, json, os, sys
d = sys.argv[1]
m = json.load(open(os.path.join(d, "manifest.json")))
bad = []
def path(e): return os.path.join("data/release", e["url"])
def check(name, e, gz):
    """the file is here, with the manifest's size and the sha256 of its content (gunzipped when `gz`)"""
    p = path(e)
    if not os.path.isfile(p): bad.append(f"{name}: {e['url']} is missing"); return
    raw = open(p, "rb").read()
    if gz and "gz" in e and len(raw) != e["gz"]: bad.append(f"{name}: {e['url']} is {len(raw)} bytes, the manifest says {e['gz']}"); return
    try: data = gzip.decompress(raw) if gz else raw
    except OSError as x: bad.append(f"{name}: {e['url']} does not gunzip ({x})"); return
    if len(data) != e["bytes"]: bad.append(f"{name}: {e['url']} holds {len(data)} bytes, the manifest says {e['bytes']}")
    elif hashlib.sha256(data).hexdigest() != e["sha256"]: bad.append(f"{name}: {e['url']} sha256 differs from the manifest")
for k, e in m["files"].items(): check(k, e, True)
check("water_digests", m["water_digests"], True)
check("synopsis", m["synopsis"], False)
if bad: sys.exit("ci-release: the release folder does not match its manifest:\n  " + "\n  ".join(bad))
print(f"ci-release: {m['data_release']}, {len(m['files'])} files + water_digests + synopsis match the manifest (size, sha256)")
print(m["basemap"]["url"], m["basemap"]["bytes"], file=open(os.path.join(d, ".basemap"), "w"))
PY
# the basemap (hundreds of MB, not read by the site build) is checked in place: it is there at the manifest's size
read -r BURL BBYTES < "data/release/$REL/.basemap"; rm -f "data/release/$REL/.basemap"
got=$(rclone lsjson --stat "$D/release/$BURL" --s3-no-check-bucket | python3 -c 'import json,sys;print(json.load(sys.stdin)["Size"])') \
  || { echo "ci-release: the basemap $BURL is not on $D (rclone, above)" >&2; exit 1; }
[[ $got == "$BBYTES" ]] || { echo "ci-release: basemap $BURL is $got bytes on R2, the manifest says $BBYTES" >&2; exit 1; }
echo "ci-release: basemap $BURL ok"
