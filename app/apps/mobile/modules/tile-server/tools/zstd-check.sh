#!/usr/bin/env bash
# (T1445) THE ZSTD READERS, PROVED ON THE COMMITTED FIXTURES (tools/fixtures/, no data/ needed): Swift, Kotlin (JVM, zstd-jni's
# Mac library) and the web decoder (packages/map/src/web/zstd.ts, run by node) print, for the 14 tiles of mini-zstd.pmtiles
# plus two misses, the same sha256 of the decompressed tile and the same per-layer feature-id hashes as the node reference
# prints for the gzip archive of the same tiles. Then each of the three broken archives must be REFUSED, naming the cause:
#   mini-zstd-nodict      "no zstd_dictionary"            mini-zstd-wrongid     "zstd_dictionary_id"
#   mini-zstd-otherdict   "Dictionary mismatch" (the phones refuse it at open, "dictionary check failed on the first tile";
#                         the web at the first tile it decodes)
# Usage: ZSTDJAR=<zstd-jni-1.6.0-2.jar> zstd-check.sh <outdir>      Prints PASS or FAIL lines; exit 1 on any FAIL.
set -u
OUT=${1:?usage: zstd-check.sh <outdir>}
T=$(cd "$(dirname "$0")" && pwd)
F=$T/fixtures
"$T/build-harnesses.sh" "$OUT" >"$OUT.build.log" 2>&1 || { echo "FAIL: build-harnesses.sh (see $OUT.build.log)"; tail -20 "$OUT.build.log"; exit 1; }
bad=0
node "$T/reference.mjs" ids "$F/mini-gzip.pmtiles" "$F/mini.list" > "$OUT/ref.txt" || { echo "FAIL: reference"; exit 1; }
echo "reference: $(grep -vc none "$OUT/ref.txt") tiles, $(grep -c none "$OUT/ref.txt") misses"
ZSTD_WEB=1 node "$T/reference.mjs" ids "$F/mini-zstd.pmtiles" "$F/mini.list" > "$OUT/web.txt" 2>"$OUT/web.err"
for who in swift kotlin; do "$OUT/harness-$who" ids "$F/mini-zstd.pmtiles" "$F/mini.list" > "$OUT/$who.txt" 2>"$OUT/$who.err"; done
for who in web swift kotlin; do
  if diff -q "$OUT/ref.txt" "$OUT/$who.txt" >/dev/null; then echo "PASS parity $who: 0 differing lines of $(wc -l < "$OUT/ref.txt")"
  else echo "FAIL parity $who: $(diff "$OUT/ref.txt" "$OUT/$who.txt" | grep -c '^[<>]') differing lines"; bad=1; fi
done
refuse() {  # <fixture> <text the refusal must hold>
  for who in web swift kotlin; do
    if [ $who = web ]; then ZSTD_WEB=1 node "$T/reference.mjs" ids "$F/$1.pmtiles" "$F/mini.list" >"$OUT/r.out" 2>"$OUT/r.err"
    else "$OUT/harness-$who" ids "$F/$1.pmtiles" "$F/mini.list" >"$OUT/r.out" 2>"$OUT/r.err"; fi
    rc=$?
    if [ $rc != 0 ] && grep -qF -- "$2" "$OUT/r.err"; then echo "PASS refused $who $1: \"$2\""
    else echo "FAIL $who $1 (exit $rc, wanted \"$2\"): $(head -c 300 "$OUT/r.err")"; bad=1; fi
  done
}
refuse mini-zstd-nodict "no zstd_dictionary"
refuse mini-zstd-wrongid "zstd_dictionary_id"
refuse mini-zstd-otherdict "Dictionary mismatch"   # the web at the first tile it decodes; the phones at open, on the first tile
# a refused archive also prints no tile line at all (never an empty tile drawn): stdout of the refusals is empty
[ -s "$OUT/r.out" ] && { echo "FAIL a refused archive printed tile lines"; bad=1; }
exit $bad
