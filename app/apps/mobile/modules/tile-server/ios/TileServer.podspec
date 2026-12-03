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
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,swift}"
end
