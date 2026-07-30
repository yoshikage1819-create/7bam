Pod::Spec.new do |spec|
  spec.name = 'VideoMeasurement'
  spec.version = '0.0.1'
  spec.summary = 'Private local AVFoundation video measurement spike.'
  spec.description = 'No-network fixture-only measurement harness for the gated M5 video profile.'
  spec.license = { :type => 'UNLICENSED' }
  spec.author = '7bam local prototype'
  spec.homepage = 'file:///video-measurement-spike'
  spec.source = { :git => 'file:///video-measurement-spike' }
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
