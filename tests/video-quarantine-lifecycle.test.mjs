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

function clipIdentity(overrides = {}) {
  return {
    objectKey: `video-quarantine/${'1'.repeat(64)}`,
    ...overrides,
  };
}

function thumbnailIdentity(overrides = {}) {
  return {
    objectKey: `video-quarantine/${'2'.repeat(64)}`,
    ...overrides,
  };
}

function jobIdentity(overrides = {}) {
  return {
    clip: clipIdentity(),
    idempotencyScope: 'video-job-scope-01',
    issuedBy: 'authenticated-server-orchestration',
    thumbnail: thumbnailIdentity(),
    ...overrides,
  };
}

function provisionalClaim(overrides = {}) {
  return {
    byteCount: 2_400_000,
    sha256: 'a'.repeat(64),
    ...overrides,
  };
}

function thumbnailProvisionalClaim(overrides = {}) {
  return {
    byteCount: 120_000,
    sha256: 'b'.repeat(64),
    ...overrides,
  };
}

function jobContract(overrides = {}) {
  return {
    identity: jobIdentity(),
    provisionalClaims: {
      clip: provisionalClaim(),
      thumbnail: thumbnailProvisionalClaim(),
    },
    ...overrides,
  };
}

function quarantineEvent(overrides = {}) {
  return {
    idempotencyKey: 'quarantine-request-01',
    jobContract: jobContract(),
    occurredAtMs: startedAtMs,
    sourceAudioPresent: true,
    type: 'quarantine',
    ...overrides,
  };
}

function identityEvent(type, idempotencyKey, occurredAtMs, overrides = {}) {
  return {
    idempotencyKey,
    jobIdentity: jobIdentity(),
    occurredAtMs,
    type,
    ...overrides,
  };
}

function clipEvidence(overrides = {}) {
  return {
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
    durationMs: 3_000,
    identity: clipIdentity(),
    inspectedBy: 'isolated-media-worker',
    malformedFileCheckPassed: true,
    metadataFree: true,
    metadataInspectionPassed: true,
    mimeType: 'video/mp4',
    noUpscaleVerified: true,
    orientationApplied: true,
    recalculatedByteCount: 2_400_000,
    recalculatedSha256: 'a'.repeat(64),
    signature: {
      ftypPresent: true,
      matchesMime: true,
      mp4Compatible: true,
    },
    sourceAudioPresent: true,
    videoCodec: 'h264',
    ...overrides,
  };
}

function thumbnailEvidence(overrides = {}) {
  return {
    correspondsToClip: true,
    format: 'jpeg',
    identity: thumbnailIdentity(),
    inspectedBy: 'isolated-media-worker',
    longEdge: 512,
    malformedFileCheckPassed: true,
    metadataFree: true,
    metadataInspectionPassed: true,
    orientationApplied: true,
    recalculatedByteCount: 120_000,
    recalculatedSha256: 'b'.repeat(64),
    shortEdge: 288,
    signatureMatches: true,
    ...overrides,
  };
}

function inspectionEvidence(overrides = {}) {
  return {
    clip: clipEvidence(),
    thumbnail: thumbnailEvidence(),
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

function objectDeletionEvidence(identity, overrides = {}) {
  return {
    deletionAttempted: true,
    deletionSucceeded: true,
    identity,
    objectExists: false,
    residueByteCount: 0,
    residueObjectCount: 0,
    ...overrides,
  };
}

function deletionEvidence(overrides = {}) {
  return {
    clip: objectDeletionEvidence(clipIdentity()),
    thumbnail: objectDeletionEvidence(thumbnailIdentity()),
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

test('TST-025 / TST-026 / TST-052: Server-issued two-object job contract is exact, immutable, and feature OFF', () => {
  const event = quarantineEvent();
  const result = transitionVideoQuarantineLifecycle(null, event);

  assert.equal(result.accepted, true);
  assert.deepEqual(result.state.jobContract, event.jobContract);
  assert.notEqual(
    result.state.jobContract.identity.clip.objectKey,
    result.state.jobContract.identity.thumbnail.objectKey,
  );
  assert.equal(
    result.state.jobContract.identity.issuedBy,
    'authenticated-server-orchestration',
  );
  assert.equal(result.state.status, 'quarantined');
  assert.equal(result.state.access, 'worker-only');
  assert.equal(result.state.assetStatus, 'none');
  assert.equal(result.state.workerEvidence, null);
  assert.equal(result.state.inspectionPolicy, null);
  assert.equal(result.state.storageAction, 'none');
  assert.equal(result.state.postCreated, false);
  assert.equal(result.state.videoFeatureEnabled, false);
  assert.equal(result.state.m5Passed, false);
  assert.equal(Object.isFrozen(result.state), true);
  assert.equal(validateVideoQuarantineLifecycleState(result.state), true);
  assert.equal(validateVideoObjectIdentity(clipIdentity()), true);
  assert.equal(validateVideoObjectIdentity(thumbnailIdentity()), true);

  for (const invalidIdentity of [
    { objectKey: 'video-quarantine/group7/clip-01' },
    { objectKey: 'video-quarantine/source.mov' },
    { objectKey: 'video-quarantine/username' },
    { objectKey: 'video-quarantine/group-identifier' },
    { objectKey: '/absolute/key' },
    { objectKey: 'video-quarantine/../clip' },
    { objectKey: 'https://provider.invalid/clip' },
    { objectKey: 'video-quarantine//clip' },
    { objectKey: `video-quarantine/${'A'.repeat(64)}` },
    { ...clipIdentity(), extra: true },
  ]) {
    assert.equal(validateVideoObjectIdentity(invalidIdentity), false);
  }

  for (const invalidContract of [
    jobContract({
      identity: jobIdentity({ thumbnail: clipIdentity() }),
    }),
    jobContract({
      identity: {
        idempotencyScope: 'video-job-scope-01',
        issuedBy: 'authenticated-server-orchestration',
        thumbnail: thumbnailIdentity(),
      },
    }),
    jobContract({
      identity: jobIdentity({ issuedBy: 'client' }),
    }),
    jobContract({
      identity: jobIdentity({ idempotencyScope: 'short' }),
    }),
    jobContract({
      provisionalClaims: {
        clip: provisionalClaim({ byteCount: 0 }),
        thumbnail: thumbnailProvisionalClaim(),
      },
    }),
    jobContract({
      provisionalClaims: {
        clip: provisionalClaim({ sha256: 'A'.repeat(64) }),
        thumbnail: thumbnailProvisionalClaim(),
      },
    }),
    { ...jobContract(), extra: true },
  ]) {
    const rejected = transitionVideoQuarantineLifecycle(
      null,
      quarantineEvent({ jobContract: invalidContract }),
    );
    assert.equal(rejected.accepted, false);
    assert.equal(rejected.postCreated, false);
    assert.equal(rejected.readyAssetCreated, false);
  }
});

test('TST-052: source URI, filename, User / Group identifiers, provider URL, and extra fields are rejected', () => {
  const event = quarantineEvent();
  for (const forbidden of [
    { sourceUri: 'file:///private/source.mov' },
    { filename: 'source.mov' },
    { userId: 'user-01' },
    { groupId: 'group-01' },
    { providerUrl: 'https://provider.invalid/object' },
    { extra: true },
  ]) {
    const result = transitionVideoQuarantineLifecycle(null, {
      ...event,
      ...forbidden,
    });
    assert.equal(result.accepted, false);
    assert.equal(result.postCreated, false);
    assert.equal(result.readyAssetCreated, false);
  }

  const nestedForbidden = jobContract({
    identity: { ...jobIdentity(), userId: 'user-01' },
  });
  assert.equal(
    transitionVideoQuarantineLifecycle(
      null,
      quarantineEvent({ jobContract: nestedForbidden }),
    ).accepted,
    false,
  );
});

test('TST-052: queue and validation require the unchanged job identity and reject timestamp regression', () => {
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
    transitionVideoQuarantineLifecycle(quarantined, {
      ...queue,
      extra: true,
    }).accepted,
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

  const swapped = jobIdentity({
    clip: thumbnailIdentity(),
    thumbnail: clipIdentity(),
  });
  const swappedResult = transitionVideoQuarantineLifecycle(
    quarantined,
    identityEvent(
      'queue-inspection',
      'queue-inspection-swapped',
      startedAtMs + 500,
      { jobIdentity: swapped },
    ),
  );
  assert.equal(swappedResult.accepted, false);
  assert.equal(swappedResult.reason, 'invalid-transition');
  assert.equal(swappedResult.postCreated, false);
  assert.equal(swappedResult.readyAssetCreated, false);
});

test('TST-052 / TST-053: provisional claims alone cannot request promotion', () => {
  const quarantined = acceptedState(null, quarantineEvent());
  const result = transitionVideoQuarantineLifecycle(
    quarantined,
    identityEvent(
      'promote',
      'promotion-with-claims-only',
      startedAtMs + 100,
    ),
  );

  assert.equal(result.accepted, false);
  assert.equal(result.reason, 'invalid-transition');
  assert.equal(result.postCreated, false);
  assert.equal(result.readyAssetCreated, false);
  assert.equal(quarantined.assetStatus, 'none');
  assert.equal(quarantined.workerEvidence, null);
});

test('TST-027 / TST-053: complete Clip and Thumbnail worker evidence preserves both immutable objects through ready', () => {
  const validating = validatingState();
  const event = inspectionEvent();
  const inspected = transitionVideoQuarantineLifecycle(validating, event);

  assert.equal(inspected.accepted, true);
  assert.equal(inspected.state.status, 'promotion-ready');
  assert.deepEqual(inspected.state.jobContract, jobContract());
  assert.deepEqual(inspected.state.workerEvidence, event.evidence);
  assert.deepEqual(inspected.state.inspectionPolicy, event.policy);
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
  assert.deepEqual(ready.jobContract.identity, validating.jobContract.identity);
  assert.deepEqual(ready.workerEvidence, inspected.state.workerEvidence);
  assert.equal(validateVideoQuarantineLifecycleState(ready), true);
});

test('TST-053: maxBytes remains Clip-only and does not add a Thumbnail byte ceiling', () => {
  const largeThumbnailBytes = 5_000_000;
  const contract = jobContract({
    provisionalClaims: {
      clip: provisionalClaim(),
      thumbnail: thumbnailProvisionalClaim({
        byteCount: largeThumbnailBytes,
      }),
    },
  });
  const quarantined = acceptedState(null, quarantineEvent({ jobContract: contract }));
  const queued = acceptedState(
    quarantined,
    identityEvent(
      'queue-inspection',
      'queue-large-thumbnail',
      startedAtMs + 500,
    ),
  );
  const validating = acceptedState(
    queued,
    identityEvent(
      'start-validation',
      'validate-large-thumbnail',
      startedAtMs + 1_000,
    ),
  );
  const result = transitionVideoQuarantineLifecycle(
    validating,
    inspectionEvent({
      evidence: inspectionEvidence({
        thumbnail: thumbnailEvidence({
          recalculatedByteCount: largeThumbnailBytes,
        }),
      }),
    }),
  );

  assert.equal(result.accepted, true);
  assert.equal(result.state.status, 'promotion-ready');
});

test('TST-027 / TST-054: existing Clip and Thumbnail inspection policies fail closed for the whole job', () => {
  const failures = [
    inspectionEvidence({ clip: clipEvidence({ durationMs: 999 }) }),
    inspectionEvidence({ clip: clipEvidence({ durationMs: 5_001 }) }),
    inspectionEvidence({ clip: clipEvidence({ mimeType: 'video/quicktime' }) }),
    inspectionEvidence({
      clip: clipEvidence({
        signature: {
          ftypPresent: true,
          matchesMime: false,
          mp4Compatible: true,
        },
      }),
    }),
    inspectionEvidence({
      clip: clipEvidence({ recalculatedByteCount: 3_000_001 }),
    }),
    inspectionEvidence({ clip: clipEvidence({ videoCodec: 'hevc' }) }),
    inspectionEvidence({ clip: clipEvidence({ audioCodec: 'none' }) }),
    inspectionEvidence({
      clip: clipEvidence({ sourceAudioPresent: false }),
    }),
    inspectionEvidence({ clip: clipEvidence({ displayWidth: 961 }) }),
    inspectionEvidence({ clip: clipEvidence({ displayHeight: 541 }) }),
    inspectionEvidence({
      clip: clipEvidence({ noUpscaleVerified: false }),
    }),
    inspectionEvidence({
      clip: clipEvidence({ orientationApplied: false }),
    }),
    inspectionEvidence({
      clip: clipEvidence({
        color: {
          dynamicRange: 'hdr',
          matrix: 'bt2020',
          primaries: 'bt2020',
          transfer: 'pq',
        },
      }),
    }),
    inspectionEvidence({
      clip: clipEvidence({ metadataInspectionPassed: false }),
    }),
    inspectionEvidence({ clip: clipEvidence({ metadataFree: false }) }),
    inspectionEvidence({
      clip: clipEvidence({ malformedFileCheckPassed: false }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ correspondsToClip: false }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ format: 'png' }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ longEdge: 513 }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ metadataInspectionPassed: false }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ metadataFree: false }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ malformedFileCheckPassed: false }),
    }),
    { ...inspectionEvidence(), extra: true },
  ];

  for (const evidence of failures) {
    const result = transitionVideoQuarantineLifecycle(
      validatingState(),
      inspectionEvent({ evidence }),
    );
    assert.equal(result.accepted, true);
    assert.equal(result.state.status, 'deletion-queued');
    assert.equal(result.state.access, 'denied');
    assert.equal(result.state.assetStatus, 'none');
    assert.equal(result.state.workerEvidence, null);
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

test('TST-027 / TST-054: injected Clip maxBytes is positive, safe, exact, and fail-closed', () => {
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

test('TST-053 / TST-054: worker identity, SHA-256, or byte-count mismatch for either object queues whole-job cleanup', () => {
  const mismatches = [
    inspectionEvidence({
      clip: clipEvidence({ identity: thumbnailIdentity() }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ identity: clipIdentity() }),
    }),
    inspectionEvidence({
      clip: clipEvidence({ recalculatedSha256: 'c'.repeat(64) }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ recalculatedSha256: 'c'.repeat(64) }),
    }),
    inspectionEvidence({
      clip: clipEvidence({ recalculatedByteCount: 2_400_001 }),
    }),
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ recalculatedByteCount: 120_001 }),
    }),
  ];

  for (const evidence of mismatches) {
    const result = transitionVideoQuarantineLifecycle(
      validatingState(),
      inspectionEvent({ evidence }),
    );
    assert.equal(result.accepted, true);
    assert.equal(result.state.status, 'deletion-queued');
    assert.equal(result.state.access, 'denied');
    assert.equal(result.state.assetStatus, 'none');
    assert.equal(result.state.postCreated, false);
  }
});

test('TST-053 / TST-054: one-sided worker evidence or one-sided pass cannot promote', () => {
  for (const evidence of [
    { clip: clipEvidence() },
    { thumbnail: thumbnailEvidence() },
    inspectionEvidence({
      thumbnail: thumbnailEvidence({ correspondsToClip: false }),
    }),
  ]) {
    const failed = transitionVideoQuarantineLifecycle(
      validatingState(),
      inspectionEvent({ evidence }),
    );
    assert.equal(failed.accepted, true);
    assert.equal(failed.state.status, 'deletion-queued');
    assert.equal(failed.state.assetStatus, 'none');
    assert.equal(failed.state.postCreated, false);

    const promotion = transitionVideoQuarantineLifecycle(
      failed.state,
      identityEvent(
        'promote',
        'promote-after-one-sided-pass',
        startedAtMs + 2_500,
      ),
    );
    assert.equal(promotion.accepted, false);
    assert.equal(promotion.readyAssetCreated, false);
    assert.equal(promotion.postCreated, false);
  }
});

test('TST-028 / TST-053 / TST-054: replay is deterministic and identity, claim, or evidence changes conflict', () => {
  const quarantine = quarantineEvent();
  const quarantined = acceptedState(null, quarantine);
  const quarantineReplay = transitionVideoQuarantineLifecycle(quarantined, {
    ...quarantine,
    jobContract: structuredClone(quarantine.jobContract),
  });
  assert.equal(quarantineReplay.accepted, true);
  assert.equal(quarantineReplay.replayed, true);
  assert.strictEqual(quarantineReplay.state, quarantined);

  for (const changedContract of [
    jobContract({
      identity: jobIdentity({
        clip: { objectKey: `video-quarantine/${'3'.repeat(64)}` },
      }),
    }),
    jobContract({
      provisionalClaims: {
        clip: provisionalClaim({ sha256: 'c'.repeat(64) }),
        thumbnail: thumbnailProvisionalClaim(),
      },
    }),
  ]) {
    const conflict = transitionVideoQuarantineLifecycle(
      quarantined,
      quarantineEvent({ jobContract: changedContract }),
    );
    assert.equal(conflict.accepted, false);
    assert.equal(conflict.reason, 'idempotency-key-conflict');
    assert.strictEqual(conflict.state, quarantined);
  }

  const validating = validatingState();
  const event = inspectionEvent();
  const first = transitionVideoQuarantineLifecycle(validating, event);
  const sameFromSameState = transitionVideoQuarantineLifecycle(
    validating,
    structuredClone(event),
  );
  const replay = transitionVideoQuarantineLifecycle(first.state, event);
  assert.deepEqual(sameFromSameState, first);
  assert.equal(replay.accepted, true);
  assert.equal(replay.replayed, true);
  assert.strictEqual(replay.state, first.state);

  const evidenceConflict = transitionVideoQuarantineLifecycle(
    first.state,
    inspectionEvent({
      evidence: inspectionEvidence({
        clip: clipEvidence({ durationMs: 3_001 }),
      }),
    }),
  );
  assert.equal(evidenceConflict.accepted, false);
  assert.equal(evidenceConflict.reason, 'idempotency-key-conflict');
  assert.equal(evidenceConflict.readyAssetCreated, false);
  assert.equal(evidenceConflict.postCreated, false);
});

test('TST-054: discard denies access to the whole job and queues both objects within one hour', () => {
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

test('TST-054: orphan boundary is exactly 30 minutes and cleanup is due within 24 hours', () => {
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

  const orphanedAtMs = validating.lastProgressAtMs + VIDEO_ORPHAN_AFTER_MS;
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

test('TST-054: deletion requires absence and zero residue evidence for both objects', () => {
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
    { clip: objectDeletionEvidence(clipIdentity()) },
    { thumbnail: objectDeletionEvidence(thumbnailIdentity()) },
    deletionEvidence({
      clip: objectDeletionEvidence(thumbnailIdentity()),
      thumbnail: objectDeletionEvidence(clipIdentity()),
    }),
    deletionEvidence({
      clip: objectDeletionEvidence(clipIdentity(), { objectExists: true }),
    }),
    deletionEvidence({
      thumbnail: objectDeletionEvidence(thumbnailIdentity(), {
        residueByteCount: 1,
      }),
    }),
    deletionEvidence({
      clip: objectDeletionEvidence(clipIdentity(), {
        residueObjectCount: 1,
      }),
    }),
    deletionEvidence({
      thumbnail: objectDeletionEvidence(thumbnailIdentity(), {
        deletionAttempted: false,
      }),
    }),
    deletionEvidence({
      clip: objectDeletionEvidence(clipIdentity(), {
        deletionSucceeded: false,
      }),
    }),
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
  assert.equal(completed.state.cleanup.deletionCompletedAtMs, deletedAtMs);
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

test('TST-054: cleanup accepts the exact deadline and rejects one millisecond late', () => {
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

test('M5-VP-04c: exact state schema rejects missing, extra, contradictory, unsafe, and duplicated values', () => {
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
    { ...valid, workerEvidence: inspectionEvidence() },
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
    assert.equal(result.readyAssetCreated, false);
    assert.equal(result.postCreated, false);
  }
});

test('M5-VP-04c: source remains dependency-free with no runtime, network, storage mutation, DB, media, or Post creation code', async () => {
  const source = await readFile(
    new URL('../src/video/videoQuarantineLifecycle.ts', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(
    source,
    /\brequire\s*\(|\bfetch\s*\(|XMLHttpRequest|WebSocket/,
  );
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
