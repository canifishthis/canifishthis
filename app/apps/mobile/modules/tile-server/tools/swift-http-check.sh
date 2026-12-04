#!/usr/bin/env bash
# (T1155) Starts the Swift server (tools/harness-swift) on the Mac and curls it: TileJSON, a tile (sha256 against the
# reference output), 204, 404s, 405, and a dead listener brought back on the same port. Usage:
#   swift-http-check.sh <harness binary> <archive.pmtiles> <reference output of reference.mjs ids>
set -u
H=$1 A=$2 REF=$3
D=$(mktemp -d)
mkfifo "$D/in"
"$H" serve "$A" < "$D/in" > "$D/out" 2> "$D/err" &
PID=$!
exec 3> "$D/in"
for _ in $(seq 50); do [ -s "$D/out" ] && break; sleep 0.1; done
U=$(head -1 "$D/out"); B=${U%.json}; PORT=$(echo "$U" | sed 's#.*:\([0-9]*\)/.*#\1#'); ROOT=${U%/*/*}
echo "tilejson url: $U"
curl -s "$U" | head -c 500; echo
T=$(grep -v none "$REF" | sed -n 3p | cut -f1)
code() { curl -s -o "$D/body" -w "%{http_code} %{content_type} bytes=%{size_download}" "$@"; }
echo "tile $T: $(code "$B/$T.mvt")  sha256 served=$(shasum -a 256 "$D/body" | cut -c1-64) reference=$(awk -F"\t" -v t="$T" '$1==t{print $2}' "$REF")"
echo "cache-control: $(curl -s -D - -o /dev/null "$B/$T.mvt" | grep -i cache-control)"
echo "no such tile (204): $(code "$B/4/0/0.mvt")  | out of zoom range (204): $(code "$B/9/0/0.mvt")"
echo "wrong secret (404): $(code "$ROOT/deadbeef/1.json")  | unknown tag (404): $(code "${U%/*}/9.json")"
echo "bad path (404): $(code "$B/1/x/y/z.mvt") | x out of range (404): $(code "$B/1/4/99999/0.mvt")"
echo "POST (405): $(code -X POST "$U")"
echo kill >&3; sleep 0.05
echo "right after the listener is closed: $(curl -s -m 2 -o /dev/null -w '%{http_code}' "$U") (000 = refused; the accept loop rebinds by itself within 0.5 s)"
sleep 1; echo revive >&3; sleep 1
echo "after revive, same port $PORT: $(code -m 2 "$U")"
echo stats >&3; sleep 0.3
echo "stats: $(tail -1 "$D/out")"
echo "--- server stderr"; cat "$D/err"
echo q >&3; wait $PID; rm -rf "$D"
