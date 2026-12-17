#!/usr/bin/env bash
# (T1155) Builds the two Mac harnesses into <outdir>: <outdir>/harness-swift and <outdir>/harness-kotlin (a wrapper).
# The Kotlin side needs a JDK and kotlinc; Android Studio ships both (set JAVA_HOME / KOTLINC to override) and the
# gradle cache has the org.json jar the reader's metadata parse uses (Android has it built in).
set -eu
OUT=${1:?usage: build-harnesses.sh <outdir>}
M=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$OUT"
swiftc -O -o "$OUT/harness-swift" "$M/tools/harness-swift/main.swift" "$M"/ios/PmTilesReader.swift "$M"/ios/MvtIds.swift "$M"/ios/TileHttpServer.swift
AS="/Applications/Android Studio.app/Contents"
export JAVA_HOME=${JAVA_HOME:-$AS/jbr/Contents/Home}
KOTLINC=${KOTLINC:-$AS/plugins/Kotlin/kotlinc/bin/kotlinc}
STDLIB=$(dirname "$KOTLINC")/../lib/kotlin-stdlib.jar
JSONJAR=${JSONJAR:-$(ls ~/.gradle/caches/modules-2/files-2.1/org.json/json/20180813/*/json-20180813.jar | head -1)}
# (T1445) the brotli decoder the Android reader links (org.brotli:dec, in the gradle cache once the app has built)
BROTLIJAR=${BROTLIJAR:-$(ls ~/.gradle/caches/modules-2/files-2.1/org.brotli/dec/0.1.2/*/dec-0.1.2.jar | head -1)}
K="$M/android/src/main/java/ca/canifishthis/tileserver"
"$KOTLINC" -nowarn -cp "$JSONJAR:$BROTLIJAR" "$K"/PmTilesReader.kt "$K"/MvtIds.kt "$K"/TileHttpServer.kt "$M/tools/harness-kotlin/Harness.kt" -d "$OUT/kclasses"
cat > "$OUT/harness-kotlin" <<W
#!/usr/bin/env bash
exec "$JAVA_HOME/bin/java" -cp "$OUT/kclasses:$STDLIB:$JSONJAR:$BROTLIJAR" HarnessKt "\$@"
W
chmod +x "$OUT/harness-kotlin"
