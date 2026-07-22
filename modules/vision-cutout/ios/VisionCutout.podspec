Pod::Spec.new do |spec|
  spec.name = 'VisionCutout'
  spec.version = '0.0.1'
  spec.summary = 'Private local Apple Vision cutout prototype module.'
  spec.description = 'Compile-ready scaffold for synthetic, on-device iOS cutout experiments.'
  spec.license = { :type => 'UNLICENSED' }
  spec.author = '7bam local prototype'
  spec.homepage = 'file:///vision-cutout-prototype'
  spec.source = { :git => 'file:///vision-cutout-prototype' }
  spec.platforms = { :ios => '16.4' }
  spec.swift_version = '5.9'
  spec.static_framework = true

  spec.dependency 'ExpoModulesCore'

  spec.source_files = '**/*.swift'
  spec.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
