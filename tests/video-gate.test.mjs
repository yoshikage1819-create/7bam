import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  assessVideoInspection,
  canEnterVideoFeature,
  cleanupRequiredNoPostOutcome,
  promotionEligibleOutcome,
  validateLocalVideoCandidate,
  validateVideoInspectionPolicyResult,
  validateVideoQuarantineAttempt,
  videoFeatureGate,
} from '../src/video/videoGate.ts';

function candidate(durationMs = 1000, overrides = {}) {
  return {
    durationMs,
    localFile: {
      exists: true,
      isFile: true,
      localUri: 'file:///private/cache/7bam/processed-clip',
    },
    provenance: 'device-processed',
    ...overrides,
  };
}

function quarantineAttempt(candidateOverrides = {}, overrides = {}) {
  return {
    candidate: candidate(1000, candidateOverrides),
    idempotencyKey: 'video-attempt-1',
    ...overrides,
  };
}

function inspection(actualDurationMs = 1000, overrides = {}) {
  return {
    actualDurationMs,
    bytesWithinApprovedPolicy: true,
    codecAllowedByApprovedPolicy: true,
    mimeSignatureMatches: true,
    ...overrides,
  };
}

test('TST-025: M5 Video feature entry remains immutable and fail-closed OFF', () => {
  assert.deepEqual(videoFeatureGate, {
    enabled: false,
    entry: 'denied',
    reason: 'm5-not-passed',
  });
  assert.equal(Object.isFrozen(videoFeatureGate), true);
  assert.equal(canEnterVideoFeature(), false);
});

test('TST-026 / TST-052: only a device-processed local clip is locally eligible', () => {
  assert.equal(validateLocalVideoCandidate(candidate()), true);
  assert.equal(
    validateLocalVideoCandidate(
      candidate(1000, { provenance: 'original-source' }),
    ),
    false,
  );

  for (const localFile of [
    undefined,
    {},
    { exists: false, isFile: true, localUri: 'file:///private/clip' },
    { exists: true, isFile: false, localUri: 'file:///private/clip' },
    { exists: true, isFile: true, localUri: '' },
    { exists: true, isFile: true, localUri: 'https://example.invalid/clip' },
    {
      exists: true,
      extra: true,
      isFile: true,
      localUri: 'file:///private/clip',
    },
  ]) {
    assert.equal(validateLocalVideoCandidate(candidate(1000, { localFile })), false);
  }
});

test('TST-026 / TST-052: local duration accepts 1000 and 5000 ms only within exact boundaries', () => {
  for (const durationMs of [999, 5001, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(validateLocalVideoCandidate(candidate(durationMs)), false);
  }
  assert.equal(
    validateLocalVideoCandidate(candidate(1000, { durationMs: undefined })),
    false,
  );
  assert.equal(validateLocalVideoCandidate(candidate(1000)), true);
  assert.equal(validateLocalVideoCandidate(candidate(5000)), true);
});

test('TST-052: local candidate and quarantine attempt reject extra or missing fields', () => {
  assert.equal(
    validateLocalVideoCandidate({ ...candidate(), unexpected: true }),
    false,
  );
  assert.equal(
    validateLocalVideoCandidate({
      localFile: candidate().localFile,
      provenance: 'device-processed',
    }),
    false,
  );
  assert.equal(validateVideoQuarantineAttempt(quarantineAttempt()), true);
  assert.equal(
    validateVideoQuarantineAttempt(
      quarantineAttempt({}, { idempotencyKey: undefined }),
    ),
    false,
  );
  assert.equal(
    validateVideoQuarantineAttempt(
      quarantineAttempt({}, { idempotencyKey: '   ' }),
    ),
    false,
  );
  assert.equal(
    validateVideoQuarantineAttempt(
      quarantineAttempt({}, { unexpected: true }),
    ),
    false,
  );
});

test('TST-027 / TST-054: supplied inspection policy result enforces 1000/5000 ms boundaries', () => {
  for (const actualDurationMs of [
    999,
    5001,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ]) {
    assert.equal(
      validateVideoInspectionPolicyResult(inspection(actualDurationMs)),
      false,
    );
    assert.strictEqual(
      assessVideoInspection(quarantineAttempt(), inspection(actualDurationMs)),
      cleanupRequiredNoPostOutcome,
    );
  }
  assert.equal(
    validateVideoInspectionPolicyResult(
      inspection(1000, { actualDurationMs: undefined }),
    ),
    false,
  );
  assert.equal(validateVideoInspectionPolicyResult(inspection(1000)), true);
  assert.equal(validateVideoInspectionPolicyResult(inspection(5000)), true);
});

test('TST-027 / TST-054: contradictory, missing, false, or extra inspection evidence fails closed', () => {
  const missingCodecEvidence = inspection();
  delete missingCodecEvidence.codecAllowedByApprovedPolicy;

  for (const invalidInspection of [
    missingCodecEvidence,
    inspection(1000, { mimeSignatureMatches: false }),
    inspection(1000, { bytesWithinApprovedPolicy: false }),
    inspection(1000, { codecAllowedByApprovedPolicy: false }),
    inspection(5001, {
      bytesWithinApprovedPolicy: true,
      codecAllowedByApprovedPolicy: true,
      mimeSignatureMatches: true,
    }),
    inspection(1000, { unexpected: true }),
  ]) {
    assert.equal(
      validateVideoInspectionPolicyResult(invalidInspection),
      false,
    );
    assert.deepEqual(
      assessVideoInspection(quarantineAttempt(), invalidInspection),
      {
        outcome: 'cleanup-required',
        postAllowed: false,
      },
    );
  }
});

test('TST-026 / TST-054: original provenance can never become promotion-eligible', () => {
  const originalAttempt = quarantineAttempt({
    provenance: 'original-source',
  });

  assert.equal(validateVideoQuarantineAttempt(originalAttempt), false);
  assert.strictEqual(
    assessVideoInspection(originalAttempt, inspection()),
    cleanupRequiredNoPostOutcome,
  );
});

test('TST-054: failed inspection requires cleanup and no Post, while pass is only promotion-eligible', () => {
  const failed = assessVideoInspection(
    quarantineAttempt(),
    inspection(1000, { mimeSignatureMatches: false }),
  );
  const passed = assessVideoInspection(quarantineAttempt(), inspection(5000));

  assert.strictEqual(failed, cleanupRequiredNoPostOutcome);
  assert.deepEqual(failed, {
    outcome: 'cleanup-required',
    postAllowed: false,
  });
  assert.equal(Object.isFrozen(failed), true);

  assert.strictEqual(passed, promotionEligibleOutcome);
  assert.deepEqual(passed, { outcome: 'promotion-eligible' });
  assert.equal(Object.isFrozen(passed), true);
});

test('M5-VP-02a: contract has no runtime, media, native, filesystem, or network dependency', async () => {
  const source = await readFile(
    new URL('../src/video/videoGate.ts', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(
    source,
    /\b(?:fetch|XMLHttpRequest|FormData)\b|expo-(?:av|image-picker|video)|react-native|node:fs|URLSession|Supabase/,
  );
});
