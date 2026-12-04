#!/usr/bin/env bash
# (T1155) THE WATCH REPLAYS what was served before it. On the 2026-12-03 emulator run Mapbox asked for the tiles in
# view as soon as its style loaded, before the colouring's watch, and never asked again: no tile event, no colours.
# Starts a harness in `serve-late` (no watch), fetches 3 tiles, checks no event came, sends "watch", and checks each of
# the 3 tiles is reported. Usage: replay-check.sh <harness> <archive.pmtiles> <reference output of reference.mjs ids>
# Prints PASS or FAIL (exit 1).
set -u
H=$1 A=$2 REF=$3
D=$(mktemp -d)
trap 'rm -rf "$D"' EXIT
mkfifo "$D/in"
"$H" serve-late "$A" < "$D/in" > "$D/out" 2> "$D/err" &
PID=$!
exec 3> "$D/in"
for _ in $(seq 100); do [ -s "$D/out" ] && break; sleep 0.1; done
U=$(head -1 "$D/out"); B=${U%.json}
# three tiles that hold lake or stream features (the reference's layer column names them)
TILES=$(grep -v none "$REF" | awk -F'\t' '$3 ~ /(^|;)(lake|stream):/ {print $1}' | head -3)
[ "$(echo "$TILES" | grep -c .)" = 3 ] || { echo "FAIL: the reference has no 3 tiles with lake/stream"; echo q >&3; exit 1; }
for t in $TILES; do curl -s -o /dev/null "$B/$t.mvt"; done
sleep 0.3
bad=0
if grep -q onTileIds "$D/err"; then echo "FAIL: an event before the watch"; bad=1; fi
echo watch >&3
for _ in $(seq 50); do [ "$(grep -c onTileIds "$D/err")" -ge 3 ] && break; sleep 0.1; done
for t in $TILES; do
  grep -q "onTileIds tag=[0-9]* $t " "$D/err" && echo "replayed $t" || { echo "FAIL: $t not reported after the watch"; bad=1; }
done
echo q >&3; wait $PID 2>/dev/null
[ $bad = 0 ] && echo PASS || { echo "--- server stderr"; cat "$D/err"; exit 1; }
