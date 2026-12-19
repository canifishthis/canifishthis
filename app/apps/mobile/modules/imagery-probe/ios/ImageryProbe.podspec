# (T1415) the iOS half of modules/imagery-probe: one Mapbox Satellite tile asked with the build's token, its HTTP status
# alone back to JS. Local module: autolinked from apps/mobile/modules.
Pod::Spec.new do |s|
  s.name           = 'ImageryProbe'
  s.version        = '1.0.0'
  s.summary        = 'One Mapbox satellite tile asked with the build token; its status alone'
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
