import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { createVideoMeasurementClient } from '../modules/video-measurement/src/VideoMeasurementModule.ts';
import {
  initialVideoMeasurementHarnessState,
  reduceVideoMeasurementHarness,
  validateVideoMeasurementRequest,
  validateVideoMeasurementResult,
} from '../src/video/videoMeasurementHarness.ts';

const jobId = 'video-measurement-fixture-1';

function request(overrides = {}) {
  return {
    durationMs: 3_000,
    fixtureRootUrl: 'file:///private/app/fixtures',
    fixtureUrl: 'file:///private/app/fixtures/fixture.mov',
    jobId,
    thumbnailTimeMs: 1_500,
    trimStartMs: 500,
    ...overrides,
  };
}

function cleanup(overrides = {}) {
  return {
    allAbsent: true,
    capturedAt: '2026-07-30T00:00:03.100Z',
    clipExists: false,
    jobDirectoryExists: false,
    partialFileExists: false,
    residueBytes: 0,
    residueCount: 0,
    thumbnailExists: false,
    ...overrides,
  };
}

function privacy(overrides = {}) {
  return {
    locationMetadataKeys: [],
    passed: true,
    unclassifiedMetadataKeys: [],
    userIdentifyingMetadataKeys: [],
    ...overrides,
  };
}

function clip(overrides = {}) {
  return {
    aspectRatioPreserved: true,
    audioCodec: 'mp4a',
    audioPresent: true,
    bytes: 2_400_000,
    color: {
      bitDepth: 8,
      bitDepthEvidence: 'measured',
      matrixTag: 'ITU_R_709_2',
      primariesTag: 'ITU_R_709_2',
      sdr: true,
      transferTag: 'ITU_R_709_2',
    },
    container: 'mp4',
    displayHeight: 540,
    displayWidth: 960,
    durationMs: 3_000,
    encodedHeight: 540,
    encodedWidth: 960,
    frameRate: 29.97,
    metadataKeys: [],
    neverUpscaled: true,
    orientation: {
      applied: true,
      displayMatchesEncoded: true,
      outputTransformIdentity: true,
    },
    privacy: privacy(),
    profileConforms: true,
    signature: {
      compatibleBrands: ['isom', 'avc1'],
      majorBrand: 'mp42',
      matchesMp4: true,
      type: 'iso-bmff-ftyp',
    },
    sourceAudioPresent: true,
    videoCodec: 'avc1',
    ...overrides,
  };
}

function thumbnail(overrides = {}) {
  return {
    bytes: 48_000,
    embeddedMetadataKeys: [],
    format: 'jpeg',
    height: 288,
    metadataKeys: ['PixelHeight', 'PixelWidth'],
    orientationApplied: true,
    privacy: privacy(),
    profileConforms: true,
    signatureMatches: true,
    width: 512,
    ...overrides,
  };
}

function phaseTimings(overrides = {}) {
  return {
    cleanupMs: 3,
    clipInspectionMs: 12,
    exportMs: 2_800,
    prepareMs: 18,
    thumbnailInspectionMs: 3,
    thumbnailMs: 92,
    totalMs: 3_100,
    ...overrides,
  };
}

function succeededResult(overrides = {}) {
  return {
    cleanup: cleanup(),
    clip: clip(),
    device: {
      batteryLevelFraction: 0.7,
      batteryMetadataOnly: true,
      batteryState: 'unplugged',
      hardwareModelIdentifier: 'iPhone16,1',
      iosSystemVersion: '18.5',
      thermalState: 'nominal',
    },
    durationMs: 3_100,
    finishedAt: '2026-07-30T00:00:03.100Z',
    jobId,
    m5Passed: false,
    measurementOnly: true,
    phaseTimings: phaseTimings(),
    processFootprint: {
      afterBytes: 125_000_000,
      beforeBytes: 100_000_000,
      maxSampledBytes: 132_000_000,
      sampleCount: 64,
      samplingIntervalMs: 50,
    },
    promotionEligible: false,
    schemaVersion: 1,
    startedAt: '2026-07-30T00:00:00.000Z',
    status: 'succeeded',
    supported: true,
    thumbnail: thumbnail(),
    uploadAllowed: false,
    ...overrides,
  };
}

function cancelledResult(overrides = {}) {
  return {
    cancellation: {
      finishedAt: '2026-07-30T00:00:00.200Z',
      idempotent: true,
      lateResultSuppressed: true,
      latencyMs: 100,
      requestedAt: '2026-07-30T00:00:00.100Z',
      terminal: true,
    },
    cleanup: cleanup({ capturedAt: '2026-07-30T00:00:00.200Z' }),
    device: {
      batteryMetadataOnly: true,
      batteryState: 'unknown',
      hardwareModelIdentifier: 'iPhone16,1',
      iosSystemVersion: '18.5',
      thermalState: 'nominal',
    },
    durationMs: 200,
    errorCode: 'cancelled',
    finishedAt: '2026-07-30T00:00:00.200Z',
    jobId,
    m5Passed: false,
    measurementOnly: true,
    phaseTimings: phaseTimings({
      clipInspectionMs: 0,
      exportMs: 80,
      thumbnailInspectionMs: 0,
      thumbnailMs: 0,
      totalMs: 200,
    }),
    promotionEligible: false,
    schemaVersion: 1,
    startedAt: '2026-07-30T00:00:00.000Z',
    status: 'cancelled',
    supported: true,
    uploadAllowed: false,
    ...overrides,
  };
}

test('M5-VP-03a: request accepts only a strict app-private fixture child file URL', () => {
  assert.equal(validateVideoMeasurementRequest(request()), true);

  for (const invalid of [
    request({ fixtureUrl: 'https://example.invalid/fixture.mov' }),
    request({ fixtureRootUrl: 'https://example.invalid/fixtures' }),
    request({ fixtureUrl: 'file:///private/app/outside.mov' }),
    request({ fixtureUrl: 'file:///private/app/fixtures' }),
    request({ fixtureUrl: 'file:///private/app/fixtures/../outside.mov' }),
    request({ fixtureUrl: 'file://host/private/app/fixtures/fixture.mov' }),
    request({ fixtureUrl: 'file:///private/app/fixtures/fixture.mov?token=x' }),
    request({ fixtureUrl: 'file:///private/app/fixtures/fixture.mov#fragment' }),
    request({ durationMs: 999 }),
    request({ durationMs: 5_001 }),
    request({ thumbnailTimeMs: 3_001 }),
    request({ thumbnailTimeMs: 3_000 }),
    request({ trimStartMs: -1 }),
    request({ unexpected: true }),
  ]) {
    assert.equal(validateVideoMeasurementRequest(invalid), false);
  }
});

test('TST-025 / M5-VP-03a: success remains measurement-only and never uploadable, promotable, or M5-passed', () => {
  const result = succeededResult();
  assert.equal(validateVideoMeasurementResult(result, jobId), true);
  assert.equal(result.measurementOnly, true);
  assert.equal(result.uploadAllowed, false);
  assert.equal(result.promotionEligible, false);
  assert.equal(result.m5Passed, false);

  for (const invalid of [
    succeededResult({ measurementOnly: false }),
    succeededResult({ uploadAllowed: true }),
    succeededResult({ promotionEligible: true }),
    succeededResult({ m5Passed: true }),
    succeededResult({ sourceFilename: 'fixture.mov' }),
    succeededResult({ sourceUri: 'file:///private/app/fixtures/fixture.mov' }),
  ]) {
    assert.equal(validateVideoMeasurementResult(invalid, jobId), false);
  }
});

test('TST-052 / TST-054: actual clip evidence enforces profile, orientation, color, codec, and duration', () => {
  for (const invalidClip of [
    clip({ videoCodec: 'hvc1' }),
    clip({ container: 'mov' }),
    clip({ durationMs: 5_002 }),
    clip({ displayWidth: 962 }),
    clip({ displayHeight: 542 }),
    clip({ aspectRatioPreserved: false }),
    clip({ neverUpscaled: false }),
    clip({ frameRate: Number.NaN }),
    clip({
      orientation: {
        applied: false,
        displayMatchesEncoded: true,
        outputTransformIdentity: true,
      },
    }),
    clip({
      color: {
        bitDepth: 10,
        bitDepthEvidence: 'measured',
        matrixTag: 'ITU_R_2020',
        primariesTag: 'ITU_R_2020',
        sdr: false,
        transferTag: 'SMPTE_ST_2084',
      },
    }),
    clip({
      signature: {
        compatibleBrands: ['qt  '],
        majorBrand: 'qt  ',
        matchesMp4: false,
        type: 'iso-bmff-ftyp',
      },
    }),
  ]) {
    assert.equal(
      validateVideoMeasurementResult(
        succeededResult({ clip: invalidClip }),
        jobId,
      ),
      false,
    );
  }
});

test('M5-VP-03a: audio presence and AAC evidence cannot contradict the source inspection', () => {
  assert.equal(
    validateVideoMeasurementResult(
      succeededResult({
        clip: clip({
          audioCodec: undefined,
          audioPresent: false,
          sourceAudioPresent: false,
        }),
      }),
      jobId,
    ),
    true,
  );

  for (const invalidClip of [
    clip({ audioPresent: false }),
    clip({ audioCodec: 'alac' }),
    clip({
      audioCodec: undefined,
      audioPresent: true,
      sourceAudioPresent: true,
    }),
    clip({
      audioCodec: 'mp4a',
      audioPresent: true,
      sourceAudioPresent: false,
    }),
  ]) {
    assert.equal(
      validateVideoMeasurementResult(
        succeededResult({ clip: invalidClip }),
        jobId,
      ),
      false,
    );
  }
});

test('M5-VP-03a: byte size is measured without inventing a hard ceiling', () => {
  assert.equal(
    validateVideoMeasurementResult(
      succeededResult({ clip: clip({ bytes: 8_000_000_000 }) }),
      jobId,
    ),
    true,
  );
  assert.equal(
    validateVideoMeasurementResult(
      succeededResult({ clip: clip({ bytes: 0 }) }),
      jobId,
    ),
    false,
  );
});

test('TST-054: a profile mismatch can return measured bytes without becoming success', () => {
  const failed = succeededResult({
    clip: clip({
      profileConforms: false,
      signature: {
        compatibleBrands: ['qt  '],
        majorBrand: 'qt  ',
        matchesMp4: false,
        type: 'iso-bmff-ftyp',
      },
      videoCodec: 'hvc1',
    }),
    errorCode: 'actual-output-profile-mismatch',
    status: 'failed',
  });

  assert.equal(validateVideoMeasurementResult(failed, jobId), true);
  assert.equal(failed.clip.bytes, 2_400_000);
  assert.equal(failed.uploadAllowed, false);
  assert.equal(failed.promotionEligible, false);
  assert.equal(failed.m5Passed, false);
});

test('TST-054: known private metadata and unexpected metadata fail closed', () => {
  const locationKey = 'quicktime.location.ISO6709';
  const userKey = 'quicktime.artist';
  const creationDateKey = 'mdta:com.apple.quicktime.creationdate';
  const customClipKey = 'mdta:com.example.custom';
  const exifKey = '{Exif}';
  const orientationKey = 'Orientation';
  const customThumbnailKey = '{Custom}.opaque';

  for (const invalid of [
    succeededResult({
      clip: clip({
        metadataKeys: [locationKey],
        privacy: privacy({
          locationMetadataKeys: [locationKey],
          passed: false,
        }),
      }),
    }),
    succeededResult({
      clip: clip({
        metadataKeys: [userKey],
        privacy: privacy({
          passed: false,
          userIdentifyingMetadataKeys: [userKey],
        }),
      }),
    }),
    succeededResult({
      clip: clip({
        metadataKeys: [creationDateKey],
        privacy: privacy({
          passed: false,
          unclassifiedMetadataKeys: [creationDateKey],
        }),
      }),
    }),
    succeededResult({
      clip: clip({
        metadataKeys: [customClipKey],
        privacy: privacy({
          passed: false,
          unclassifiedMetadataKeys: [customClipKey],
        }),
      }),
    }),
    succeededResult({
      clip: clip({ metadataKeys: [customClipKey] }),
    }),
    succeededResult({
      thumbnail: thumbnail({
        embeddedMetadataKeys: [exifKey],
        metadataKeys: ['PixelHeight', 'PixelWidth', exifKey],
        privacy: privacy({
          passed: false,
          unclassifiedMetadataKeys: [exifKey],
        }),
      }),
    }),
    succeededResult({
      thumbnail: thumbnail({
        metadataKeys: [orientationKey, 'PixelHeight', 'PixelWidth'],
        orientationApplied: false,
        privacy: privacy({
          passed: false,
          unclassifiedMetadataKeys: [orientationKey],
        }),
      }),
    }),
    succeededResult({
      thumbnail: thumbnail({
        embeddedMetadataKeys: [customThumbnailKey],
        metadataKeys: [
          'PixelHeight',
          'PixelWidth',
          customThumbnailKey,
        ],
        privacy: privacy({
          passed: false,
          unclassifiedMetadataKeys: [customThumbnailKey],
        }),
      }),
    }),
    succeededResult({
      thumbnail: thumbnail({
        metadataKeys: [
          'PixelHeight',
          'PixelWidth',
          customThumbnailKey,
        ],
      }),
    }),
  ]) {
    assert.equal(validateVideoMeasurementResult(invalid, jobId), false);
  }
});

test('M5-VP-03a: cancellation is terminal and late success is suppressed', () => {
  const processing = reduceVideoMeasurementHarness(
    initialVideoMeasurementHarnessState,
    { request: request(), type: 'start' },
  );
  const cancelling = reduceVideoMeasurementHarness(processing, {
    type: 'cancel-requested',
  });
  const lateSuccess = reduceVideoMeasurementHarness(cancelling, {
    jobId,
    result: succeededResult(),
    type: 'native-result',
  });

  assert.equal(processing.status, 'processing');
  assert.equal(cancelling.status, 'cancelling');
  assert.equal(lateSuccess.status, 'cancelled');
  assert.equal(lateSuccess.lateResultSuppressed, true);
  assert.equal(lateSuccess.result, undefined);
  assert.deepEqual(lateSuccess.cleanup, cleanup());
});

test('M5-VP-03a: cancellation evidence rejects non-idempotence, non-terminal state, and residue', () => {
  assert.equal(validateVideoMeasurementResult(cancelledResult(), jobId), true);

  for (const invalid of [
    cancelledResult({
      cancellation: {
        ...cancelledResult().cancellation,
        idempotent: false,
      },
    }),
    cancelledResult({
      cancellation: {
        ...cancelledResult().cancellation,
        terminal: false,
      },
    }),
    cancelledResult({
      cleanup: cleanup({
        allAbsent: false,
        clipExists: true,
        jobDirectoryExists: true,
        residueBytes: 100,
        residueCount: 1,
      }),
    }),
    cancelledResult({
      cleanup: cleanup({ allAbsent: true, residueCount: 1 }),
    }),
  ]) {
    assert.equal(validateVideoMeasurementResult(invalid, jobId), false);
  }
});

test('M5-VP-03a: optional native module fails closed without a path or media result', async () => {
  const client = createVideoMeasurementClient(null);
  const result = await client.startMeasurement(request());

  assert.equal(result.status, 'unsupported');
  assert.equal(result.supported, false);
  assert.equal(result.uploadAllowed, false);
  assert.equal(result.promotionEligible, false);
  assert.equal(result.m5Passed, false);
  assert.equal(result.clip, undefined);
  assert.equal(result.thumbnail, undefined);
  assert.equal('fixtureUrl' in result, false);
  assert.equal(result.cleanup.allAbsent, true);
});

test('M5-VP-03a: static native boundary is fixture-only, AVFoundation-only, no-network, and cleanup-first', async () => {
  const [swiftSource, moduleSource, typesSource, packageSource, appSource] =
    await Promise.all([
      readFile(
        new URL(
          '../modules/video-measurement/ios/VideoMeasurementModule.swift',
          import.meta.url,
        ),
        'utf8',
      ),
      readFile(
        new URL('../modules/video-measurement/index.ts', import.meta.url),
        'utf8',
      ),
      readFile(
        new URL(
          '../modules/video-measurement/src/VideoMeasurement.types.ts',
          import.meta.url,
        ),
        'utf8',
      ),
      readFile(new URL('../package.json', import.meta.url), 'utf8'),
      readFile(new URL('../App.tsx', import.meta.url), 'utf8'),
    ]);

  assert.match(swiftSource, /import AVFoundation/);
  assert.match(swiftSource, /AVAssetExportSession/);
  assert.match(swiftSource, /AVAssetExportPresetHighestQuality/);
  assert.doesNotMatch(swiftSource, /AVAssetExportPresetHEVC/);
  assert.match(swiftSource, /AVFileType\.mp4|outputFileType = \.mp4/);
  assert.match(swiftSource, /AVMetadataItemFilter\.forSharing\(\)/);
  assert.match(swiftSource, /AVVideoColorPrimaries_ITU_R_709_2/);
  assert.match(swiftSource, /AVVideoTransferFunction_ITU_R_709_2/);
  assert.match(swiftSource, /AVVideoYCbCrMatrix_ITU_R_709_2/);
  assert.match(swiftSource, /resolvingSymlinksInPath/);
  assert.match(swiftSource, /NSHomeDirectory\(\)/);
  assert.match(swiftSource, /isStrictChild/);
  assert.match(swiftSource, /copyCGImage/);
  assert.match(swiftSource, /UTType\.jpeg/);
  assert.match(swiftSource, /unclassifiedMetadataKeys/);
  assert.doesNotMatch(
    swiftSource,
    /kCGImageDestinationLossyCompressionQuality:\s*0\.84,\s*kCGImagePropertyOrientation/,
  );
  assert.match(swiftSource, /CMFormatDescriptionGetMediaSubType/);
  assert.match(swiftSource, /CMFormatDescriptionGetExtensions/);
  assert.match(swiftSource, /TASK_VM_INFO/);
  assert.match(swiftSource, /cancelExport\(\)/);
  assert.match(swiftSource, /job\.completion\.wait\(\)/);
  assert.match(swiftSource, /lateResultSuppressed": true/);
  assert.match(swiftSource, /cleanupSnapshot\(jobId:/);
  assert.match(swiftSource, /"uploadAllowed": false/);
  assert.match(swiftSource, /"promotionEligible": false/);
  assert.match(swiftSource, /"m5Passed": false/);
  assert.doesNotMatch(
    swiftSource,
    /URLSession|PHPhotoLibrary|PhotoKit|Supabase|https?:\/\/|NSLog|os_log|print\(/,
  );
  assert.doesNotMatch(swiftSource, /value\["fixture(?:Url|RootUrl)"\]/);
  assert.match(moduleSource, /requireOptionalNativeModule/);
  assert.match(typesSource, /measurementOnly: true/);
  assert.doesNotMatch(
    packageSource,
    /expo-(?:av|video|image-picker)|ffmpeg|video-compress/,
  );
  assert.doesNotMatch(appSource, /VideoMeasurement|videoMeasurementClient/);
});
