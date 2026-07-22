import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { createVisionCutoutClient } from '../modules/vision-cutout/src/VisionCutoutModule.ts';
import {
  canStartVisionCutout,
  createVisionCutoutUnmountPlan,
  initialVisionCutoutPrototypeState,
  reduceVisionCutoutPrototype,
  validateVisionCutoutCapability,
  validateVisionCutoutSucceededResult,
} from '../src/prototypes/visionCutoutState.ts';

const supportedCapability = Object.freeze({
  ios17OrLater: true,
  nativeModuleAvailable: true,
  platform: 'ios',
  supported: true,
  visionApiAvailable: true,
});

function readyState() {
  return reduceVisionCutoutPrototype(
    reduceVisionCutoutPrototype(initialVisionCutoutPrototypeState, {
      type: 'check-capability',
    }),
    { capability: supportedCapability, type: 'capability-result' },
  );
}

function successfulResult(jobId = 'prototype-cutout-job-1', overrides = {}) {
  return {
    alpha: true,
    durationMs: 125,
    finishedAt: '2026-07-22T01:00:00.125Z',
    fixtureId: 'foreground-shape',
    inputHeight: 512,
    inputWidth: 512,
    jobId,
    mime: 'image/png',
    outputBytes: 2048,
    outputHeight: 340,
    outputLocalUri:
      `file:///private/cache/vision-cutout-prototype/${jobId}-token.png`,
    outputWidth: 280,
    startedAt: '2026-07-22T01:00:00.000Z',
    status: 'succeeded',
    supported: true,
    ...overrides,
  };
}

test('prototype state transitions from capability checking through one valid success', () => {
  const ready = readyState();
  assert.equal(ready.status, 'idle');
  assert.equal(canStartVisionCutout(ready), true);

  const processing = reduceVisionCutoutPrototype(ready, {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });
  assert.equal(processing.status, 'processing');

  const succeeded = reduceVisionCutoutPrototype(processing, {
    jobId: 'prototype-cutout-job-1',
    result: successfulResult(),
    type: 'native-result',
  });
  assert.equal(succeeded.status, 'succeeded');
  assert.equal(succeeded.result?.outputBytes, 2048);
});

test('unsupported capability fails closed before a prototype job starts', () => {
  const checking = reduceVisionCutoutPrototype(initialVisionCutoutPrototypeState, {
    type: 'check-capability',
  });
  const unsupported = reduceVisionCutoutPrototype(checking, {
    capability: {
      ios17OrLater: false,
      nativeModuleAvailable: false,
      platform: 'unknown',
      supported: false,
      unsupportedReason: 'module-unavailable',
      visionApiAvailable: false,
    },
    type: 'capability-result',
  });
  const attempted = reduceVisionCutoutPrototype(unsupported, {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });

  assert.equal(unsupported.status, 'unsupported');
  assert.equal(canStartVisionCutout(unsupported), false);
  assert.strictEqual(attempted, unsupported);
  assert.equal(validateVisionCutoutCapability(supportedCapability), true);
  assert.equal(validateVisionCutoutCapability({ ...supportedCapability, platform: 'unknown' }), false);
});

test('a duplicate start is rejected while the single active job is processing', () => {
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });
  const duplicate = reduceVisionCutoutPrototype(processing, {
    jobId: 'prototype-cutout-job-2',
    type: 'start',
  });

  assert.strictEqual(duplicate, processing);
  assert.equal(duplicate.activeJobId, 'prototype-cutout-job-1');
});

test('cancelled state never promotes a late successful native result', () => {
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });
  const cancelling = reduceVisionCutoutPrototype(processing, {
    type: 'cancel-requested',
  });
  const lateSuccess = reduceVisionCutoutPrototype(cancelling, {
    jobId: 'prototype-cutout-job-1',
    result: successfulResult(),
    type: 'native-result',
  });

  assert.equal(cancelling.status, 'cancelling');
  assert.equal(lateSuccess.status, 'cancelled');
  assert.equal(lateSuccess.result, undefined);
});

test('cancel acknowledgement remains cancelling until the processing call reaches a terminal result', () => {
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });
  const cancelling = reduceVisionCutoutPrototype(processing, {
    type: 'cancel-requested',
  });
  const acknowledged = reduceVisionCutoutPrototype(cancelling, {
    jobId: 'prototype-cutout-job-1',
    result: {
      durationMs: 1,
      finishedAt: '2026-07-22T01:00:00.001Z',
      fixtureId: 'foreground-shape',
      jobId: 'prototype-cutout-job-1',
      startedAt: '2026-07-22T01:00:00.000Z',
      status: 'cancelling',
      supported: true,
    },
    type: 'native-result',
  });

  assert.strictEqual(acknowledged, cancelling);
  assert.equal(acknowledged.activeJobId, 'prototype-cutout-job-1');
});

test('a stale job result cannot replace a newer active job', () => {
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId: 'prototype-cutout-job-2',
    type: 'start',
  });
  const stale = reduceVisionCutoutPrototype(processing, {
    jobId: 'prototype-cutout-job-1',
    result: successfulResult('prototype-cutout-job-1'),
    type: 'native-result',
  });

  assert.strictEqual(stale, processing);
});

test('success metadata rejects non-finite, non-PNG, non-alpha, and unsafe output values', () => {
  const jobId = 'prototype-cutout-job-1';
  assert.equal(
    validateVisionCutoutSucceededResult(successfulResult(jobId), jobId, 'foreground-shape'),
    true,
  );
  for (const invalid of [
    successfulResult(jobId, { durationMs: Number.NaN }),
    successfulResult(jobId, { finishedAt: '2026-07-21T01:00:00.000Z' }),
    successfulResult(jobId, { outputBytes: Number.POSITIVE_INFINITY }),
    successfulResult(jobId, { mime: 'image/jpeg' }),
    successfulResult(jobId, { alpha: false }),
    successfulResult(jobId, { outputLocalUri: 'https://example.invalid/cutout.png' }),
    successfulResult(jobId, { outputLocalUri: 'file:///private/cache/vision-cutout-prototype/../escape.png' }),
  ]) {
    assert.equal(
      validateVisionCutoutSucceededResult(invalid, jobId, 'foreground-shape'),
      false,
    );
  }

  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId,
    type: 'start',
  });
  const failed = reduceVisionCutoutPrototype(processing, {
    jobId,
    result: successfulResult(jobId, { outputWidth: 0 }),
    type: 'native-result',
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.errorCode, 'invalid-result-metadata');
});

test('cleanup clears the temporary output URI from state', () => {
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });
  const succeeded = reduceVisionCutoutPrototype(processing, {
    jobId: 'prototype-cutout-job-1',
    result: successfulResult(),
    type: 'native-result',
  });
  const cleaned = reduceVisionCutoutPrototype(succeeded, {
    jobId: 'prototype-cutout-job-1',
    type: 'cleanup-completed',
  });

  assert.equal(cleaned.status, 'cleaned');
  assert.equal(cleaned.result, undefined);
});

test('cleanup failure retains the job URI so cleanup can be retried', () => {
  const jobId = 'prototype-cutout-job-1';
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId,
    type: 'start',
  });
  const succeeded = reduceVisionCutoutPrototype(processing, {
    jobId,
    result: successfulResult(),
    type: 'native-result',
  });
  const failed = reduceVisionCutoutPrototype(succeeded, {
    errorCode: 'cleanup-failed',
    jobId,
    type: 'operation-failed',
  });

  assert.equal(failed.status, 'failed');
  assert.equal(failed.result?.outputLocalUri, successfulResult().outputLocalUri);
  assert.equal(canStartVisionCutout(failed), false);
  assert.equal(createVisionCutoutUnmountPlan(failed).cleanupJobId, jobId);
});

test('unmount plan requests cancellation and cleanup without promoting an Asset', () => {
  const processing = reduceVisionCutoutPrototype(readyState(), {
    jobId: 'prototype-cutout-job-1',
    type: 'start',
  });
  assert.deepEqual(createVisionCutoutUnmountPlan(processing), {
    cancelJobId: 'prototype-cutout-job-1',
    cleanupJobId: 'prototype-cutout-job-1',
  });

  const succeeded = reduceVisionCutoutPrototype(processing, {
    jobId: 'prototype-cutout-job-1',
    result: successfulResult(),
    type: 'native-result',
  });
  assert.deepEqual(createVisionCutoutUnmountPlan(succeeded), {
    cancelJobId: undefined,
    cleanupJobId: 'prototype-cutout-job-1',
  });
});

test('optional native module client fails closed without crashing when unavailable', async () => {
  const client = createVisionCutoutClient(null);
  const capability = await client.getCapability();
  const result = await client.startSyntheticCutout(
    'foreground-shape',
    'prototype-cutout-job-1',
  );

  assert.equal(capability.supported, false);
  assert.equal(capability.unsupportedReason, 'module-unavailable');
  assert.equal(result.status, 'unsupported');
  assert.equal(result.outputLocalUri, undefined);
});

test('static source inspection documents scaffold boundaries but does not prove Swift compile, Vision behavior, rendering, or accessibility behavior', async () => {
  const [swiftSource, moduleSource, screenSource, appSource, packageSource] =
    await Promise.all([
      readFile(new URL('../modules/vision-cutout/ios/VisionCutoutModule.swift', import.meta.url), 'utf8'),
      readFile(new URL('../modules/vision-cutout/index.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/screens/VisionCutoutPrototypeScreen.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../App.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../package.json', import.meta.url), 'utf8'),
    ]);

  assert.match(swiftSource, /VNGenerateForegroundInstanceMaskRequest/);
  assert.match(swiftSource, /#available\(iOS 17\.0/);
  assert.match(swiftSource, /request\?\.cancel\(\)/);
  assert.match(swiftSource, /vision-cutout-prototype/);
  assert.doesNotMatch(swiftSource, /fatalError|URLSession|https?:\/\//);
  assert.match(moduleSource, /requireOptionalNativeModule/);
  assert.match(screenSource, /Synthetic fixture only/);
  assert.match(screenSource, /accessibilityRole="button"/);
  assert.match(screenSource, /accessibilityState=/);
  assert.match(screenSource, /accessible=\{false\}/);
  assert.match(appSource, /EXPO_PUBLIC_7BAM_LOCAL_PREVIEW === 'vision-cutout'/);
  assert.match(appSource, /useState<LocalMockPreview>\(editorMock\.initialPreview\)/);
  assert.doesNotMatch(packageSource, /expo-image-picker|segmentation|vision-camera/);
  assert.doesNotMatch(
    swiftSource + moduleSource + screenSource,
    /PhotoLibrary|PHPhotoLibrary|Supabase|fetch\(|reuse grant|PageRevision/,
  );
});
