#!/usr/bin/env bash
# (T1445 zstd spike) Builds tile_zstd.wasm: zstd 1.5.7's decoder only (ios/zstd, vendored), freestanding, one DDict, static
# contexts (no malloc). Needs a clang with the wasm32 target and wasm-ld: the Android NDK's (28.x) has both.
#   build.sh [NDK clang dir]   -> zstd-wasm/tile_zstd.wasm
set -eu
D=$(cd "$(dirname "$0")" && pwd)
Z=$D/../../ios/zstd
NDK=${1:-$(ls -d ~/Library/Android/sdk/ndk/28.*/toolchains/llvm/prebuilt/darwin-x86_64/bin | tail -1)}
SRC=("$D/tile_zstd.c" "$Z"/common/{debug,entropy_common,error_private,fse_decompress,zstd_common,xxhash}.c "$Z"/decompress/{huf_decompress,zstd_ddict,zstd_decompress,zstd_decompress_block}.c)
"$NDK/clang" --target=wasm32 -ffreestanding -nostdlib -Oz -mbulk-memory -DZSTD_DISABLE_ASM=1 -DDYNAMIC_BMI2=0 -DNDEBUG \
  -I"$D/shim" -I"$Z" -fvisibility=hidden -Wl,--no-entry -Wl,--export-memory -Wl,--export=reserve -Wl,--export=init_dict \
  -Wl,--export=content_size -Wl,--export=decode -Wl,--strip-all -Wl,-z,stack-size=65536 -o "$D/tile_zstd.wasm" "${SRC[@]}"
ls -l "$D/tile_zstd.wasm"
