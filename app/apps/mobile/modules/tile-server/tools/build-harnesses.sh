#!/usr/bin/env bash
# (T1155) Builds the two Mac harnesses into <outdir>: <outdir>/harness-swift and <outdir>/harness-kotlin (a wrapper).
# The Kotlin side needs a JDK and kotlinc; Android Studio ships both (set JAVA_HOME / KOTLINC to override) and the
# gradle cache has the org.json jar the reader's metadata parse uses (Android has it built in).
set -eu
OUT=${1:?usage: build-harnesses.sh <outdir>}
M=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$OUT"
# (T1445 spike) zstd's vendored decoder (ios/zstd, decompress-only) is compiled to objects and linked in; Swift sees it
# through the bridging header ios/zstd/TileServerZstd.h
ZO="$OUT/zstd-obj"; mkdir -p "$ZO"
for f in "$M"/ios/zstd/common/*.c "$M"/ios/zstd/decompress/*.c; do
  clang -O2 -DZSTD_DISABLE_ASM=1 -DDYNAMIC_BMI2=0 -I"$M/ios/zstd" -c "$f" -o "$ZO/$(basename "$f" .c).o"
done
swiftc -O -import-objc-header "$M/ios/zstd/TileServerZstd.h" -Xcc -I"$M/ios/zstd" -o "$OUT/harness-swift" "$M/tools/harness-swift/main.swift" "$M"/ios/PmTilesReader.swift "$M"/ios/Zstd.swift "$M"/ios/MvtIds.swift "$M"/ios/TileHttpServer.swift "$ZO"/*.o
AS="/Applications/Android Studio.app/Contents"
export JAVA_HOME=${JAVA_HOME:-$AS/jbr/Contents/Home}
KOTLINC=${KOTLINC:-$AS/plugins/Kotlin/kotlinc/bin/kotlinc}
STDLIB=$(dirname "$KOTLINC")/../lib/kotlin-stdlib.jar
JSONJAR=${JSONJAR:-$(ls ~/.gradle/caches/modules-2/files-2.1/org.json/json/20180813/*/json-20180813.jar | head -1)}
# (T1445) the brotli decoder the Android reader links (org.brotli:dec, in the gradle cache once the app has built)
BROTLIJAR=${BROTLIJAR:-$(ls ~/.gradle/caches/modules-2/files-2.1/org.brotli/dec/0.1.2/*/dec-0.1.2.jar | head -1)}
# (T1445 spike) zstd-jni, the decoder the Android reader links (the jar carries the Mac dylib; the aar carries the phone .so files)
ZSTDJAR=${ZSTDJAR:?set ZSTDJAR to zstd-jni-1.6.0-2.jar (com.github.luben:zstd-jni, BSD-2)}
K="$M/android/src/main/java/ca/canifishthis/tileserver"
"$KOTLINC" -nowarn -cp "$JSONJAR:$BROTLIJAR:$ZSTDJAR" "$K"/PmTilesReader.kt "$K"/MvtIds.kt "$K"/TileHttpServer.kt "$M/tools/harness-kotlin/Harness.kt" -d "$OUT/kclasses"
cat > "$OUT/harness-kotlin" <<W
#!/usr/bin/env bash
exec "$JAVA_HOME/bin/java" -cp "$OUT/kclasses:$STDLIB:$JSONJAR:$BROTLIJAR:$ZSTDJAR" HarnessKt "\$@"
W
chmod +x "$OUT/harness-kotlin"
