#!/usr/bin/env bash
# (T1445) Builds the web map's zstd decoder: zstd 1.5.7's decoder only (ios/zstd, vendored), freestanding, one DDict, static
# contexts (no malloc). Needs a clang with the wasm32 target and wasm-ld: the Android NDK's (28.x) has both.
#   build.sh [NDK clang dir]
# Writes apps/mobile/public/tile-zstd-<first 8 hex of its sha256>.wasm (the site serves public/ at its root; a content-named
# file is never paired with a cached older one) and removes the older tile-zstd-*.wasm. Then put the name into
# packages/map/src/web/zstd.ts ZSTD_WASM_FILE (a test fails until it matches the file).
set -eu
D=$(cd "$(dirname "$0")" && pwd)
Z=$D/../../ios/zstd
PUB=$D/../../../../public
NDK=${1:-$(ls -d ~/Library/Android/sdk/ndk/28.*/toolchains/llvm/prebuilt/darwin-x86_64/bin | tail -1)}
SRC=("$D/tile_zstd.c" "$Z"/common/{debug,entropy_common,error_private,fse_decompress,zstd_common,xxhash}.c "$Z"/decompress/{huf_decompress,zstd_ddict,zstd_decompress,zstd_decompress_block}.c)
T=$(mktemp)
trap 'rm -f "$T"' EXIT
"$NDK/clang" --target=wasm32 -ffreestanding -nostdlib -Oz -mbulk-memory -DZSTD_DISABLE_ASM=1 -DDYNAMIC_BMI2=0 -DNDEBUG \
  -I"$D/shim" -I"$Z" -fvisibility=hidden -Wl,--no-entry -Wl,--export-memory -Wl,--export=reserve -Wl,--export=init_dict \
  -Wl,--export=content_size -Wl,--export=decode -Wl,--strip-all -Wl,-z,stack-size=65536 -o "$T" "${SRC[@]}"
H=$(shasum -a 256 "$T" | cut -c1-8)
mkdir -p "$PUB"
rm -f "$PUB"/tile-zstd-*.wasm
cp "$T" "$PUB/tile-zstd-$H.wasm"
ls -l "$PUB/tile-zstd-$H.wasm"
echo "ZSTD_WASM_FILE = tile-zstd-$H.wasm"
