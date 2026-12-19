# (T1155) modules/tile-server: a loopback HTTP server for the Mapbox trial build, which cannot read PMTiles. Local module:
# autolinked from apps/mobile/modules.
Pod::Spec.new do |s|
  s.name           = 'TileServer'
  s.version        = '1.0.0'
  s.summary        = 'Serves local PMTiles archives over http on 127.0.0.1 and reports each tile\'s feature ids'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'canifishthis'
  s.homepage       = 'https://canifishthis.ca'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  # (T1445) zstd 1.5.7's decoder (common + decompress, no compressor, no threads), vendored in zstd/ for the dictionary tiles
  # (PMTiles compression 4); Zstd.swift sees it through the public headers below. No asm (the amd64 .S is left out), no BMI2
  # dispatch: both are speed-ups the phone does not need.
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) ZSTD_DISABLE_ASM=1 DYNAMIC_BMI2=0',
    'HEADER_SEARCH_PATHS' => '$(inherited) "$(PODS_TARGET_SRCROOT)/zstd" "$(PODS_TARGET_SRCROOT)/zstd/common" "$(PODS_TARGET_SRCROOT)/zstd/decompress"',
  }
  s.source_files = "*.{h,m,swift}", "zstd/**/*.{h,c}"
  s.public_header_files = "zstd/TileServerZstd.h", "zstd/zstd.h", "zstd/zstd_errors.h"
end
