import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  transitionVideoQuarantineLifecycle,
  validateVideoObjectIdentity,
  validateVideoQuarantineLifecycleState,
  VIDEO_FAILED_DELETE_WITHIN_MS,
  VIDEO_ORPHAN_AFTER_MS,
  VIDEO_ORPHAN_DELETE_WITHIN_MS,
} from '../src/video/videoQuarantineLifecycle.ts';

const startedAtMs = 1_000_000;

function identity(overrides = {}) {
  return {
    byteCount: 2_400_000,
    objectKey: `video-quarantine/${'1'.repeat(64)}`,
    sha256: 'a'.repeat(64),
    ...overrides,
  };
}

function quarantineEvent(overrides = {}) {
  return {
    idempotencyKey: 'quarantine-request-01',
    identity: identity(),
    occurredAtMs: startedAtMs,
    sourceAudioPresent: true,
    type: 'quarantine',
    ...overrides,
  };
}

function identityEvent(type, idempotencyKey, occurredAtMs, overrides = {}) {
  return {
    idempotencyKey,
    identity: identity(),
    occurredAtMs,
    type,
    ...overrides,
  };
}

function inspectionEvidence(overrides = {}) {
  return {
    actualByteCount: 2_400_000,
    actualDurationMs: 3_000,
    aspectRatioPreserved: true,
    audioCodec: 'aac',
    audioPresent: true,
    color: {
      dynamicRange: 'sdr',
      matrix: 'bt709',
      primaries: 'bt709',
      transfer: 'bt709',
    },
    displayHeight: 540,
    displayMatchesEncoded: true,
    displayWidth: 960,
    identity: identity(),
    inspectedBy: 'isolated-media-worker',
    malformedFileCheckPassed: true,
    metadataFree: true,
    metadataInspectionPassed: true,
    mimeType: 'video/mp4',
    noUpscaleVerified: true,
    orientationApplied: true,
    signature: {
      ftypPresent: true,
      matchesMime: true,
      mp4Compatible: true,
    },
    sourceAudioPresent: true,
    thumbnail: {
      correspondsToVideo: true,
      format: 'jpeg',
      longEdge: 512,
      metadataFree: true,
      metadataInspectionPassed: true,
      orientationApplied: true,
      shortEdge: 288,
      signatureMatches: true,
    },
    videoCodec: 'h264',
    ...overrides,
  };
}

function inspectionEvent(overrides = {}) {
  return {
    evidence: inspectionEvidence(),
    idempotencyKey: 'inspection-request-01',
    occurredAtMs: startedAtMs + 2_000,
    policy: { maxBytes: 3_000_000 },
    type: 'inspection-result',
    ...overrides,
  };
}

function deletionEvidence(overrides = {}) {
  return {
    deletionAttempted: true,
    deletionSucceeded: true,
    identity: identity(),
    objectExists: false,
    residueByteCount: 0,
    residueObjectCount: 0,
    ...overrides,
  };
}

function acceptedState(current, event) {
  const result = transitionVideoQuarantineLifecycle(current, event);
  assert.equal(result.accepted, true, JSON.stringify(result));
  return result.state;
}

function validatingState() {
  const quarantined = acceptedState(null, quarantineEvent());
  const queued = acceptedState(
    quarantined,
    identityEvent(
      'queue-inspection',
      'queue-inspection-01',
      startedAtMs + 500,
    ),
  );
  return acceptedState(
    queued,
    identityEvent(
      'start-validation',
      'start-validation-01',
      startedAtMs + 1_000,
    ),
  );
}

test('TST-025 / TST-026 / TST-052: quarantine accepts only exact processed-object identity and remains feature OFF', () => {
  const event = quarantineEvent();
  const result = transitionVideoQuarantineLifecycle(null, event);

  assert.equal(result.accepted, true);
  assert.deepEqual(result.state.identity, event.identity);
  assert.equal(result.state.status, 'quarantined');
  assert.equal(result.state.access, 'worker-only');
  assert.equal(result.state.assetStatus, 'none');
  assert.equal(result.state.storageAction, 'none');
  assert.equal(result.state.postCreated, false);
  assert.equal(result.state.videoFeatureEnabled, false);
  assert.equal(result.state.m5Passed, false);
  assert.equal(Object.isFrozen(result.state), true);
  assert.equal(validateVideoQuarantineLifecycleState(result.state), true);

  for (const invalidIdentity of [
    identity({ objectKey: 'video-quarantine/group7/clip-01' }),
    identity({ objectKey: 'video-quarantine/source.mov' }),
    identity({ objectKey: 'video-quarantine/username' }),
    identity({ objectKey: 'video-quarantine/group-identifier' }),
    identity({ objectKey: '/absolute/key' }),
    identity({ objectKey: 'video-quarantine/../clip' }),
    identity({ objectKey: 'https://provider.invalid/clip' }),
    identity({ objectKey: 'video-quarantine//clip' }),
    identity({ sha256: 'A'.repeat(64) }),
    identity({ sha256: 'a'.repeat(63) }),
    identity({ byteCount: 0 }),
    identity({ byteCount: Number.NaN }),
    identity({ byteCount: Number.MAX_SAFE_INTEGER + 1 }),
    { ...identity(), extra: true },
  ]) {
    assert.equal(validateVideoObjectIdentity(invalidIdentity), false);
    assert.equal(
      transitionVideoQuarantineLifecycle(
        null,
        quarantineEvent({ identity: invalidIdentity }),
      ).accepted,
      false,
    );
  }

  for (const invalidEvent of [
    { ...event, originalFilename: 'source.mov' },
    { ...event, sourceUri: 'file:///private/source.mov' },
    { ...event, signedUrl: 'https://provider.invalid/signed' },
    { ...event, idempotencyKey: 'short' },
    { ...event, occurredAtMs: Number.POSITIVE_INFINITY },
  ]) {
    assert.equal(
      transitionVideoQuarantineLifecycle(null, invalidEvent).accepted,
      false,
    );
  }
});

test('TST-052: quarantine, queue, and validating transitions reject extra fields and timestamp regression', () => {
  const quarantined = acceptedState(null, quarantineEvent());
  const queue = identityEvent(
    'queue-inspection',
    'queue-inspection-01',
    startedAtMs + 500,
  );
  const queued = acceptedState(quarantined, queue);
  const validating = acceptedState(
    queued,
    identityEvent(
      'start-validation',
      'start-validation-01',
      startedAtMs + 1_000,
    ),
  );

  assert.equal(queued.status, 'queued');
  assert.equal(validating.status, 'validating');
  assert.equal(validateVideoQuarantineLifecycleState(validating), true);
  assert.equal(
    transitionVideoQuarantineLifecycle(
      quarantined,
      { ...queue, extra: true },
    ).accepted,
    false,
  );
  assert.equal(
    transitionVideoQuarantineLifecycle(
      queued,
      identityEvent(
        'start-validation',
        'start-validation-old',
        startedAtMs + 499,
      ),
    ).reason,
    'timestamp-regression',
  );
});

test('TST-027 / TST-053: complete worker evidence promotes the same immutable object without a Post or storage rewrite', () => {
  const validating = validatingState();
  const event = inspectionEvent();
  const inspected = transitionVideoQuarantineLifecycle(validating, event);

  assert.equal(inspected.accepted, true);
  assert.equal(inspected.state.status, 'promotion-ready');
  assert.deepEqual(inspected.state.identity, identity());
  assert.equal(inspected.state.assetStatus, 'promotion-ready');
  assert.equal(inspected.state.storageAction, 'none');
  assert.equal(inspected.state.postCreated, false);
  assert.equal(inspected.state.videoFeatureEnabled, false);
  assert.equal(inspected.state.m5Passed, false);

  const ready = acceptedState(
    inspected.state,
    identityEvent(
      'promote',
      'logical-promotion-01',
      startedAtMs + 2_500,
    ),
  );
  assert.equal(ready.status, 'ready');
  assert.equal(ready.access, 'private-asset');
  assert.equal(ready.assetStatus, 'ready');
  assert.equal(ready.storageAction, 'none');
  assert.equal(ready.postCreated, false);
  assert.deepEqual(ready.identity, validating.identity);
  assert.equal(validateVideoQuarantineLifecycleState(ready), true);
});

test('TST-027 / TST-054: duration, MIME/signature, byte, codec, audio, profile, metadata, thumbnail, and malformed evidence fail to cleanup', () => {
  const failures = [
    inspectionEvidence({ actualDurationMs: 999 }),
    inspectionEvidence({ actualDurationMs: 5_001 }),
    inspectionEvidence({ mimeType: 'video/quicktime' }),
    inspectionEvidence({
      signature: {
        ftypPresent: true,
        matchesMime: false,
        mp4Compatible: true,
      },
    }),
    inspectionEvidence({ actualByteCount: 3_000_001 }),
    inspectionEvidence({ videoCodec: 'hevc' }),
    inspectionEvidence({ audioCodec: 'none' }),
    inspectionEvidence({ sourceAudioPresent: false }),
    inspectionEvidence({ displayWidth: 961 }),
    inspectionEvidence({ displayHeight: 541 }),
    inspectionEvidence({ noUpscaleVerified: false }),
    inspectionEvidence({ orientationApplied: false }),
    inspectionEvidence({
      color: {
        dynamicRange: 'hdr',
        matrix: 'bt2020',
        primaries: 'bt2020',
        transfer: 'pq',
      },
    }),
    inspectionEvidence({ metadataInspectionPassed: false }),
    inspectionEvidence({ metadataFree: false }),
    inspectionEvidence({ malformedFileCheckPassed: false }),
    inspectionEvidence({
      thumbnail: {
        ...inspectionEvidence().thumbnail,
        correspondsToVideo: false,
      },
    }),
    inspectionEvidence({
      thumbnail: {
        ...inspectionEvidence().thumbnail,
        format: 'png',
      },
    }),
    inspectionEvidence({
      thumbnail: {
        ...inspectionEvidence().thumbnail,
        longEdge: 513,
      },
    }),
    { ...inspectionEvidence(), extra: true },
  ];

  for (const evidence of failures) {
    const validating = validatingState();
    const result = transitionVideoQuarantineLifecycle(
      validating,
      inspectionEvent({ evidence }),
    );
    assert.equal(result.accepted, true);
    assert.equal(result.state.status, 'deletion-queued');
    assert.equal(result.state.access, 'denied');
    assert.equal(result.state.assetStatus, 'none');
    assert.equal(result.state.postCreated, false);
    assert.equal(result.state.cleanup.trigger, 'validation-failure');
    assert.equal(result.state.cleanup.deletionQueued, true);
    assert.equal(result.state.cleanup.deletionIdempotent, true);
    assert.equal(
      result.state.cleanup.deleteDueAtMs,
      inspectionEvent().occurredAtMs + VIDEO_FAILED_DELETE_WITHIN_MS,
    );
    assert.equal(validateVideoQuarantineLifecycleState(result.state), true);
  }
});

test('TST-027 / TST-054: maxBytes is injected, positive, safe, exact, and fail-closed', () => {
  for (const policy of [
    undefined,
    {},
    { maxBytes: 0 },
    { maxBytes: Number.NaN },
    { maxBytes: Number.POSITIVE_INFINITY },
    { maxBytes: Number.MAX_SAFE_INTEGER + 1 },
    { maxBytes: 3_000_000, extra: true },
    { maxBytes: 2_399_999 },
  ]) {
    const result = transitionVideoQuarantineLifecycle(
      validatingState(),
      inspectionEvent({ policy }),
    );
    assert.equal(result.accepted, true);
    assert.equal(result.state.status, 'deletion-queued');
    assert.equal(result.state.assetStatus, 'none');
    assert.equal(result.state.postCreated, false);
  }
});

test('TST-053 / TST-054: any object key, SHA-256, or byte-count mismatch denies promotion and queues cleanup', () => {
  for (const mismatchedIdentity of [
    identity({ objectKey: `video-quarantine/${'2'.repeat(64)}` }),
    identity({ sha256: 'b'.repeat(64) }),
    identity({ byteCount: 2_400_001 }),
  ]) {
    const result = transitionVideoQuarantineLifecycle(
      validatingState(),
      inspectionEvent({
        evidence: inspectionEvidence({
          actualByteCount: mismatchedIdentity.byteCount,
          identity: mismatchedIdentity,
        }),
      }),
    );
    assert.equal(result.accepted, true);
    assert.equal(result.state.status, 'deletion-queued');
    assert.equal(result.state.access, 'denied');
    assert.equal(result.state.assetStatus, 'none');
    assert.equal(result.state.postCreated, false);
  }
});

test('TST-028 / TST-053 / TST-054: same idempotency evidence replays deterministically and changed identity/evidence conflicts', () => {
  const quarantine = quarantineEvent();
  const quarantined = acceptedState(null, quarantine);
  const quarantineReplay = transitionVideoQuarantineLifecycle(
    quarantined,
    { ...quarantine, identity: { ...quarantine.identity } },
  );
  assert.equal(quarantineReplay.accepted, true);
  assert.equal(quarantineReplay.replayed, true);
  assert.strictEqual(quarantineReplay.state, quarantined);

  const identityConflict = transitionVideoQuarantineLifecycle(
    quarantined,
    quarantineEvent({
      identity: identity({ sha256: 'b'.repeat(64) }),
    }),
  );
  assert.equal(identityConflict.accepted, false);
  assert.equal(identityConflict.reason, 'idempotency-key-conflict');
  assert.strictEqual(identityConflict.state, quarantined);

  const validating = validatingState();
  const event = inspectionEvent();
  const first = transitionVideoQuarantineLifecycle(validating, event);
  const sameFromSameState = transitionVideoQuarantineLifecycle(
    validating,
    event,
  );
  const replay = transitionVideoQuarantineLifecycle(first.state, event);
  assert.deepEqual(sameFromSameState, first);
  assert.equal(replay.accepted, true);
  assert.equal(replay.replayed, true);
  assert.strictEqual(replay.state, first.state);

  const evidenceConflict = transitionVideoQuarantineLifecycle(
    first.state,
    inspectionEvent({
      evidence: inspectionEvidence({ actualDurationMs: 3_001 }),
    }),
  );
  assert.equal(evidenceConflict.accepted, false);
  assert.equal(evidenceConflict.reason, 'idempotency-key-conflict');
  assert.equal(evidenceConflict.readyAssetCreated, false);
  assert.equal(evidenceConflict.postCreated, false);
});

test('TST-054: explicit discard immediately denies access and queues idempotent deletion within one hour', () => {
  const quarantined = acceptedState(null, quarantineEvent());
  const discardedAtMs = startedAtMs + 10;
  const discarded = acceptedState(
    quarantined,
    identityEvent(
      'discard',
      'discard-request-01',
      discardedAtMs,
    ),
  );

  assert.equal(discarded.status, 'deletion-queued');
  assert.equal(discarded.access, 'denied');
  assert.equal(discarded.assetStatus, 'none');
  assert.equal(discarded.cleanup.trigger, 'discard');
  assert.equal(discarded.cleanup.triggeredAtMs, discardedAtMs);
  assert.equal(
    discarded.cleanup.deleteDueAtMs,
    discardedAtMs + VIDEO_FAILED_DELETE_WITHIN_MS,
  );
  assert.equal(discarded.cleanup.deletionQueued, true);
  assert.equal(discarded.cleanup.deletionIdempotent, true);
  assert.equal(discarded.postCreated, false);
  assert.equal(validateVideoQuarantineLifecycleState(discarded), true);
});

test('TST-054: orphaning requires 30 minutes without progress and queues deletion within 24 hours', () => {
  const validating = validatingState();
  const tooEarly = transitionVideoQuarantineLifecycle(
    validating,
    identityEvent(
      'orphan-check',
      'orphan-check-early',
      validating.lastProgressAtMs + VIDEO_ORPHAN_AFTER_MS - 1,
    ),
  );
  assert.equal(tooEarly.accepted, false);
  assert.equal(tooEarly.reason, 'orphan-threshold-not-met');
  assert.strictEqual(tooEarly.state, validating);

  const orphanedAtMs =
    validating.lastProgressAtMs + VIDEO_ORPHAN_AFTER_MS;
  const orphaned = acceptedState(
    validating,
    identityEvent(
      'orphan-check',
      'orphan-check-due',
      orphanedAtMs,
    ),
  );
  assert.equal(orphaned.status, 'orphaned');
  assert.equal(orphaned.access, 'denied');
  assert.equal(orphaned.assetStatus, 'none');
  assert.equal(orphaned.cleanup.trigger, 'orphan');
  assert.equal(orphaned.cleanup.deletionQueued, true);
  assert.equal(
    orphaned.cleanup.deleteDueAtMs,
    orphanedAtMs + VIDEO_ORPHAN_DELETE_WITHIN_MS,
  );
  assert.equal(orphaned.postCreated, false);
  assert.equal(validateVideoQuarantineLifecycleState(orphaned), true);
});

test('TST-054: deletion completes only for the same identity with coherent zero-residue evidence', () => {
  const cleanupPending = acceptedState(
    acceptedState(null, quarantineEvent()),
    identityEvent(
      'discard',
      'discard-before-delete',
      startedAtMs + 100,
    ),
  );
  const deletedAtMs = startedAtMs + 200;

  for (const evidence of [
    deletionEvidence({
      identity: identity({ sha256: 'b'.repeat(64) }),
    }),
    deletionEvidence({ objectExists: true }),
    deletionEvidence({ residueByteCount: 1 }),
    deletionEvidence({ residueObjectCount: 1 }),
    deletionEvidence({ deletionAttempted: false }),
    deletionEvidence({ deletionSucceeded: false }),
    {
      ...deletionEvidence(),
      objectExists: false,
      residueByteCount: 1,
      residueObjectCount: 0,
    },
    { ...deletionEvidence(), extra: true },
  ]) {
    const rejected = transitionVideoQuarantineLifecycle(cleanupPending, {
      evidence,
      idempotencyKey: 'delete-completion-invalid',
      occurredAtMs: deletedAtMs,
      type: 'deletion-complete',
    });
    assert.equal(rejected.accepted, false);
    assert.equal(rejected.reason, 'invalid-cleanup-evidence');
    assert.strictEqual(rejected.state, cleanupPending);
    assert.equal(rejected.readyAssetCreated, false);
    assert.equal(rejected.postCreated, false);
  }

  const completionEvent = {
    evidence: deletionEvidence(),
    idempotencyKey: 'delete-completion-valid',
    occurredAtMs: deletedAtMs,
    type: 'deletion-complete',
  };
  const completed = transitionVideoQuarantineLifecycle(
    cleanupPending,
    completionEvent,
  );
  assert.equal(completed.accepted, true);
  assert.equal(completed.state.status, 'deleted');
  assert.equal(completed.state.access, 'deleted');
  assert.equal(completed.state.assetStatus, 'none');
  assert.equal(completed.state.cleanup.zeroResidue, true);
  assert.equal(
    completed.state.cleanup.deletionCompletedAtMs,
    deletedAtMs,
  );
  assert.equal(completed.state.postCreated, false);
  assert.equal(validateVideoQuarantineLifecycleState(completed.state), true);

  const replay = transitionVideoQuarantineLifecycle(
    completed.state,
    completionEvent,
  );
  assert.equal(replay.accepted, true);
  assert.equal(replay.replayed, true);
  assert.strictEqual(replay.state, completed.state);
});

test('TST-054: cleanup completion accepts the exact deadline and rejects one millisecond late', () => {
  const validationFailed = acceptedState(
    validatingState(),
    inspectionEvent({ policy: { maxBytes: 2_399_999 } }),
  );
  const discarded = acceptedState(
    acceptedState(null, quarantineEvent()),
    identityEvent(
      'discard',
      'discard-deadline-boundary',
      startedAtMs + 100,
    ),
  );
  const validating = validatingState();
  const orphaned = acceptedState(
    validating,
    identityEvent(
      'orphan-check',
      'orphan-deadline-boundary',
      validating.lastProgressAtMs + VIDEO_ORPHAN_AFTER_MS,
    ),
  );

  for (const cleanupPending of [validationFailed, discarded, orphaned]) {
    const dueAtMs = cleanupPending.cleanup.deleteDueAtMs;
    const trigger = cleanupPending.cleanup.trigger;
    const completed = acceptedState(cleanupPending, {
      evidence: deletionEvidence(),
      idempotencyKey: `delete-at-deadline-${trigger}`,
      occurredAtMs: dueAtMs,
      type: 'deletion-complete',
    });

    assert.equal(completed.cleanup.deletionCompletedAtMs, dueAtMs);
    assert.equal(validateVideoQuarantineLifecycleState(completed), true);

    const late = transitionVideoQuarantineLifecycle(cleanupPending, {
      evidence: deletionEvidence(),
      idempotencyKey: `delete-after-deadline-${trigger}`,
      occurredAtMs: dueAtMs + 1,
      type: 'deletion-complete',
    });
    assert.equal(late.accepted, false);
    assert.equal(late.reason, 'cleanup-deadline-exceeded');
    assert.strictEqual(late.state, cleanupPending);
    assert.equal(late.readyAssetCreated, false);
    assert.equal(late.postCreated, false);

    const invalidLateDeletedState = structuredClone(completed);
    invalidLateDeletedState.cleanup.deletionCompletedAtMs = dueAtMs + 1;
    invalidLateDeletedState.lastProgressAtMs = dueAtMs + 1;
    assert.equal(
      validateVideoQuarantineLifecycleState(invalidLateDeletedState),
      false,
    );
  }
});

test('M5-VP-04b: exact state schema rejects missing, extra, contradictory, unsafe, and duplicated values', () => {
  const valid = acceptedState(null, quarantineEvent());
  const duplicateReceipt = structuredClone(valid);
  duplicateReceipt.receipts.push({ ...duplicateReceipt.receipts[0] });

  for (const invalid of [
    { ...valid, extra: true },
    { ...valid, postCreated: true },
    { ...valid, videoFeatureEnabled: true },
    { ...valid, m5Passed: true },
    { ...valid, storageAction: 'move' },
    { ...valid, lastProgressAtMs: Number.NaN },
    { ...valid, status: 'ready' },
    { ...valid, access: 'private-asset' },
    duplicateReceipt,
  ]) {
    assert.equal(validateVideoQuarantineLifecycleState(invalid), false);
    const result = transitionVideoQuarantineLifecycle(
      invalid,
      identityEvent(
        'queue-inspection',
        'queue-after-invalid-state',
        startedAtMs + 500,
      ),
    );
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'invalid-state');
    assert.equal(result.state, null);
  }
});

test('M5-VP-04b: source is dependency-free and contains no runtime, network, storage mutation, DB, Supabase, media, or Post creation code', async () => {
  const source = await readFile(
    new URL('../src/video/videoQuarantineLifecycle.ts', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(source, /\brequire\s*\(|\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(
    source,
    /Supabase|PostgreSQL|database|node:fs|FileSystem|AVFoundation|ffmpeg|expo-|react-native/,
  );
  assert.doesNotMatch(
    source,
    /\b(?:move|copy|upload|recompress|createPost|insertPost)\s*\(/i,
  );
  assert.doesNotMatch(source, /postCreated:\s*true/);
  assert.doesNotMatch(
    source,
    /storageAction:\s*['"](?:move|copy|upload|recompress)['"]/i,
  );
});
