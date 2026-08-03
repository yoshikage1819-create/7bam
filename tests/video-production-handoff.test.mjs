import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  transitionVideoProductionHandoff,
  validateVideoProductionHandoffState,
  VIDEO_LOCAL_STAGING_MAX_AGE_MS,
} from '../src/video/videoProductionHandoff.ts';

const startedAtMs = 2_000_000;

function staging(overrides = {}) {
  return {
    clip: {
      localIdentity: `local_${'1'.repeat(32)}`,
      role: 'primary-object',
    },
    manifest: {
      localIdentity: `local_${'3'.repeat(32)}`,
      role: 'local-manifest',
    },
    processingJobIdentity: 'processing_job_00000001',
    thumbnail: {
      localIdentity: `local_${'2'.repeat(32)}`,
      role: 'immutable-derivative',
    },
    videoAssetAggregateIdentity: 'video_asset_aggregate_0001',
    ...overrides,
  };
}

function stageEvent(overrides = {}) {
  return {
    idempotencyKey: 'production-stage-01',
    occurredAtMs: startedAtMs,
    sourceKind: 'production-preparation',
    staging: staging(),
    type: 'stage-production',
    ...overrides,
  };
}

function claims() {
  return {
    clip: {
      byteCount: 2_400_000,
      sha256: 'a'.repeat(64),
    },
    thumbnail: {
      byteCount: 120_000,
      sha256: 'b'.repeat(64),
    },
  };
}

function claimsEvent(overrides = {}) {
  return {
    claims: claims(),
    idempotencyKey: 'production-claims-01',
    occurredAtMs: startedAtMs + 100,
    type: 'record-provisional-claims',
    ...overrides,
  };
}

function serverJob(overrides = {}) {
  return {
    clipObjectKey: `video-quarantine/${'1'.repeat(64)}`,
    idempotencyScope: 'server-job-scope-01',
    issuedBy: 'authenticated-server-orchestration',
    processingJobIdentity: staging().processingJobIdentity,
    thumbnailObjectKey: `video-quarantine/${'2'.repeat(64)}`,
    ...overrides,
  };
}

function serverJobEvent(overrides = {}) {
  return {
    idempotencyKey: 'server-job-binding-01',
    occurredAtMs: startedAtMs + 200,
    serverJob: serverJob(),
    type: 'bind-server-job',
    ...overrides,
  };
}

function attemptEvent(overrides = {}) {
  return {
    actor: 'user',
    attemptIdentity: 'upload_attempt_00000001',
    automatic: false,
    execution: 'foreground',
    idempotencyKey: 'upload-attempt-event-01',
    idempotencyScope: serverJob().idempotencyScope,
    occurredAtMs: startedAtMs + 300,
    operation: 'initial-upload',
    processingJobIdentity: staging().processingJobIdentity,
    type: 'record-upload-attempt',
    ...overrides,
  };
}

function receiptEvent(object, overrides = {}) {
  const isClip = object === 'clip';
  return {
    evidence: {
      attemptIdentity: 'upload_attempt_00000001',
      confirmedBy: 'authenticated-server-orchestration',
      objectKey: isClip
        ? serverJob().clipObjectKey
        : serverJob().thumbnailObjectKey,
      processingJobIdentity: staging().processingJobIdentity,
      receiptIdentity: isClip
        ? 'server_receipt_clip_0001'
        : 'server_receipt_thumbnail_01',
    },
    idempotencyKey: isClip
      ? 'clip-receipt-event-01'
      : 'thumbnail-receipt-event-01',
    object,
    occurredAtMs: isClip ? startedAtMs + 400 : startedAtMs + 500,
    type: 'record-upload-receipt',
    ...overrides,
  };
}

function cleanupRequestEvent(overrides = {}) {
  return {
    idempotencyKey: 'cleanup-request-event-01',
    occurredAtMs: startedAtMs + 600,
    processingJobIdentity: staging().processingJobIdentity,
    type: 'request-local-cleanup',
    ...overrides,
  };
}

function absenceEvidence(localIdentity, overrides = {}) {
  return {
    absent: true,
    localIdentity,
    residueByteCount: 0,
    residueEntryCount: 0,
    ...overrides,
  };
}

function cleanupEvidence(completedAtMs, overrides = {}) {
  const identities = staging();
  return {
    clip: absenceEvidence(identities.clip.localIdentity),
    completedAtMs,
    manifest: absenceEvidence(identities.manifest.localIdentity),
    thumbnail: absenceEvidence(identities.thumbnail.localIdentity),
    ...overrides,
  };
}

function cleanupCompleteEvent(completedAtMs, overrides = {}) {
  return {
    evidence: cleanupEvidence(completedAtMs),
    idempotencyKey: 'cleanup-complete-event-01',
    occurredAtMs: completedAtMs,
    type: 'record-cleanup-complete',
    ...overrides,
  };
}

function acceptedState(current, event) {
  const result = transitionVideoProductionHandoff(current, event);
  assert.equal(result.accepted, true, JSON.stringify(result));
  return result.state;
}

function claimedState() {
  return acceptedState(
    acceptedState(null, stageEvent()),
    claimsEvent(),
  );
}

function serverBoundState() {
  return acceptedState(claimedState(), serverJobEvent());
}

function inProgressState() {
  return acceptedState(serverBoundState(), attemptEvent());
}

test('TST-081: measurement input is rejected and production staging requires both objects', () => {
  const measurement = transitionVideoProductionHandoff(null, {
    ...stageEvent(),
    sourceKind: 'measurement-harness-output',
  });
  assert.equal(measurement.accepted, false);
  assert.equal(measurement.reason, 'invalid-event');

  for (const invalidStaging of [
    {
      ...staging(),
      clip: undefined,
    },
    {
      clip: staging().clip,
      manifest: staging().manifest,
      processingJobIdentity: staging().processingJobIdentity,
      videoAssetAggregateIdentity: staging().videoAssetAggregateIdentity,
    },
    {
      ...staging(),
      thumbnail: staging().clip,
    },
  ]) {
    const result = transitionVideoProductionHandoff(
      null,
      stageEvent({ staging: invalidStaging }),
    );
    assert.equal(result.accepted, false);
  }

  const state = acceptedState(null, stageEvent());
  assert.equal(state.staging.clip.role, 'primary-object');
  assert.equal(state.staging.thumbnail.role, 'immutable-derivative');
  assert.equal(state.status, 'staged');
  assert.equal(state.assetReadiness, 'not-ready');
  assert.equal(state.m5Passed, false);
  assert.equal(state.videoFeatureEnabled, false);
  assert.equal(state.postCreated, false);
  assert.equal(state.uploadPerformed, false);
  assert.equal(state.storageAction, 'none');
  assert.equal(validateVideoProductionHandoffState(state), true);
});

test('TST-082: both claims precede exact authenticated Server job binding', () => {
  const staged = acceptedState(null, stageEvent());
  const tooEarly = transitionVideoProductionHandoff(
    staged,
    serverJobEvent(),
  );
  assert.equal(tooEarly.accepted, false);
  assert.equal(tooEarly.reason, 'invalid-transition');

  for (const invalidClaims of [
    { clip: claims().clip },
    {
      clip: { ...claims().clip, byteCount: 0 },
      thumbnail: claims().thumbnail,
    },
    {
      clip: { ...claims().clip, sha256: 'A'.repeat(64) },
      thumbnail: claims().thumbnail,
    },
    {
      clip: claims().clip,
      thumbnail: claims().thumbnail,
      extra: true,
    },
  ]) {
    const result = transitionVideoProductionHandoff(
      staged,
      claimsEvent({ claims: invalidClaims }),
    );
    assert.equal(result.accepted, false);
  }

  const claimed = acceptedState(staged, claimsEvent());
  for (const invalidJob of [
    serverJob({
      issuedBy: 'client',
    }),
    serverJob({
      thumbnailObjectKey: serverJob().clipObjectKey,
    }),
    serverJob({
      idempotencyScope: 'short',
    }),
    serverJob({
      processingJobIdentity: 'processing_job_other_001',
    }),
  ]) {
    const result = transitionVideoProductionHandoff(
      claimed,
      serverJobEvent({ serverJob: invalidJob }),
    );
    assert.equal(result.accepted, false);
  }

  const bound = acceptedState(claimed, serverJobEvent());
  assert.notEqual(
    bound.serverJob.clipObjectKey,
    bound.serverJob.thumbnailObjectKey,
  );
  assert.equal(
    bound.serverJob.processingJobIdentity,
    bound.staging.processingJobIdentity,
  );
});

test('TST-082: source URI, filename, and library identifier cannot enter event or state schema', () => {
  for (const forbidden of [
    { sourceUri: 'file:///private/source.mov' },
    { filename: 'source.mov' },
    { libraryIdentifier: 'photo-library-item-01' },
  ]) {
    const result = transitionVideoProductionHandoff(null, {
      ...stageEvent(),
      ...forbidden,
    });
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'invalid-event');

    const nested = transitionVideoProductionHandoff(
      null,
      stageEvent({
        staging: {
          ...staging(),
          ...forbidden,
        },
      }),
    );
    assert.equal(nested.accepted, false);
  }
});

test('TST-083: one receipt remains incomplete and both receipts alone permit whole-set cleanup', () => {
  const inProgress = inProgressState();
  const clipReceived = acceptedState(
    inProgress,
    receiptEvent('clip'),
  );
  assert.equal(clipReceived.status, 'handoff-in-progress');
  assert.notEqual(clipReceived.receipts.clip, null);
  assert.equal(clipReceived.receipts.thumbnail, null);
  assert.deepEqual(clipReceived.localPresence, {
    clip: 'present',
    manifest: 'present',
    thumbnail: 'present',
  });
  assert.equal(
    transitionVideoProductionHandoff(
      clipReceived,
      cleanupRequestEvent(),
    ).accepted,
    false,
  );

  const receiptsConfirmed = acceptedState(
    clipReceived,
    receiptEvent('thumbnail'),
  );
  assert.equal(receiptsConfirmed.status, 'receipts-confirmed');
  assert.equal(receiptsConfirmed.postCreated, false);
  assert.equal(receiptsConfirmed.uploadPerformed, false);

  const cleanupPending = acceptedState(
    receiptsConfirmed,
    cleanupRequestEvent(),
  );
  assert.equal(cleanupPending.cleanup.trigger, 'both-receipts');
  assert.deepEqual(cleanupPending.cleanup.targets, {
    clipLocalIdentity: staging().clip.localIdentity,
    manifestLocalIdentity: staging().manifest.localIdentity,
    thumbnailLocalIdentity: staging().thumbnail.localIdentity,
  });

  const completedAtMs = startedAtMs + 700;
  const cleaned = acceptedState(
    cleanupPending,
    cleanupCompleteEvent(completedAtMs),
  );
  assert.equal(cleaned.status, 'cleaned');
  assert.deepEqual(cleaned.localPresence, {
    clip: 'absent',
    manifest: 'absent',
    thumbnail: 'absent',
  });
  assert.equal(cleaned.storageAction, 'none');
  assert.equal(validateVideoProductionHandoffState(cleaned), true);
});

test('TST-084: discard and retention cleanup require all three zero-residue evidence records', () => {
  const discardedAtMs = startedAtMs + 50;
  const discarded = acceptedState(
    acceptedState(null, stageEvent()),
    {
      idempotencyKey: 'discard-event-0001',
      occurredAtMs: discardedAtMs,
      processingJobIdentity: staging().processingJobIdentity,
      requestedBy: 'user',
      type: 'discard',
    },
  );
  assert.equal(discarded.cleanup.trigger, 'user-discard');
  assert.equal(discarded.cleanup.completeByMs, discardedAtMs);
  assert.deepEqual(Object.keys(discarded.cleanup.targets).sort(), [
    'clipLocalIdentity',
    'manifestLocalIdentity',
    'thumbnailLocalIdentity',
  ]);

  const invalidEvidence = cleanupEvidence(discardedAtMs, {
    manifest: absenceEvidence(staging().manifest.localIdentity, {
      residueEntryCount: 1,
    }),
  });
  const residue = transitionVideoProductionHandoff(discarded, {
    ...cleanupCompleteEvent(discardedAtMs),
    evidence: invalidEvidence,
  });
  assert.equal(residue.accepted, false);
  assert.equal(residue.reason, 'invalid-cleanup-evidence');

  const cleaned = acceptedState(
    discarded,
    cleanupCompleteEvent(discardedAtMs),
  );
  assert.equal(cleaned.cleanup.evidence.manifest.residueByteCount, 0);

  const staged = acceptedState(
    null,
    stageEvent({ idempotencyKey: 'retention-stage-0001' }),
  );
  const deadline =
    staged.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS;
  const due = acceptedState(staged, {
    idempotencyKey: 'retention-cleanup-due-01',
    occurredAtMs: deadline,
    processingJobIdentity: staging().processingJobIdentity,
    type: 'request-retention-cleanup',
  });
  assert.equal(due.cleanup.trigger, 'retention-deadline');
  assert.equal(due.cleanup.completeByMs, deadline);
  assert.equal(
    acceptedState(
      due,
      cleanupCompleteEvent(deadline, {
        idempotencyKey: 'retention-complete-due-01',
      }),
    ).status,
    'cleaned',
  );

  const late = transitionVideoProductionHandoff(staged, {
    idempotencyKey: 'retention-cleanup-late-01',
    occurredAtMs: deadline + 1,
    processingJobIdentity: staging().processingJobIdentity,
    type: 'request-retention-cleanup',
  });
  assert.equal(late.accepted, false);
  assert.equal(late.reason, 'cleanup-deadline-exceeded');
});

test('TST-085: only explicit foreground User retry is accepted and no object becomes independently READY', () => {
  const inProgress = inProgressState();
  for (const invalidRetry of [
    attemptEvent({
      attemptIdentity: 'upload_attempt_00000002',
      idempotencyKey: 'retry-background-0001',
      operation: 'retry-upload',
      execution: 'background',
    }),
    attemptEvent({
      attemptIdentity: 'upload_attempt_00000003',
      automatic: true,
      idempotencyKey: 'retry-automatic-0001',
      operation: 'retry-upload',
    }),
    attemptEvent({
      actor: 'system',
      attemptIdentity: 'upload_attempt_00000004',
      idempotencyKey: 'retry-system-actor-01',
      operation: 'retry-upload',
    }),
  ]) {
    const result = transitionVideoProductionHandoff(
      inProgress,
      invalidRetry,
    );
    assert.equal(result.accepted, false);
    assert.equal(result.postCreated, false);
    assert.equal(result.readyAssetCreated, false);
    assert.equal(result.uploadPerformed, false);
  }

  const retried = acceptedState(
    inProgress,
    attemptEvent({
      attemptIdentity: 'upload_attempt_00000005',
      idempotencyKey: 'retry-foreground-user-01',
      occurredAtMs: startedAtMs + 350,
      operation: 'retry-upload',
    }),
  );
  assert.equal(retried.uploadAttempts.length, 2);
  assert.equal(retried.uploadAttempts[1].execution, 'foreground');
  assert.equal(retried.uploadAttempts[1].automatic, false);
  assert.equal(retried.assetReadiness, 'not-ready');
  assert.equal(retried.postCreated, false);

  const contradictory = structuredClone(retried);
  contradictory.assetReadiness = 'ready';
  assert.equal(
    validateVideoProductionHandoffState(contradictory),
    false,
  );
});

test('TST-085: 65 explicit foreground User retries keep the uncapped state valid', () => {
  let state = inProgressState();

  for (let index = 1; index <= 65; index += 1) {
    const suffix = String(index).padStart(4, '0');
    state = acceptedState(
      state,
      attemptEvent({
        attemptIdentity: `upload_attempt_retry_${suffix}`,
        idempotencyKey: `retry-foreground-sequence-${suffix}`,
        occurredAtMs: startedAtMs + 400 + index,
        operation: 'retry-upload',
      }),
    );
    assert.equal(validateVideoProductionHandoffState(state), true);
  }

  assert.equal(state.uploadAttempts.length, 66);
  assert.equal(state.replayReceipts.length, 69);
  assert.equal(state.uploadAttempts[65].execution, 'foreground');
  assert.equal(state.uploadAttempts[65].automatic, false);
  assert.equal(state.assetReadiness, 'not-ready');
  assert.equal(state.postCreated, false);
  assert.equal(state.uploadPerformed, false);
});

test('exact schemas reject missing, extra, unknown, and contradictory fields', () => {
  const valid = acceptedState(null, stageEvent());
  const missing = structuredClone(valid);
  delete missing.localPresence.manifest;

  for (const invalid of [
    { ...valid, extra: true },
    { ...valid, m5Passed: true },
    { ...valid, videoFeatureEnabled: true },
    { ...valid, postCreated: true },
    { ...valid, uploadPerformed: true },
    { ...valid, storageAction: 'upload' },
    { ...valid, status: 'receipts-confirmed' },
    {
      ...valid,
      localPresence: {
        clip: 'absent',
        manifest: 'present',
        thumbnail: 'present',
      },
    },
    missing,
  ]) {
    assert.equal(validateVideoProductionHandoffState(invalid), false);
    const result = transitionVideoProductionHandoff(
      invalid,
      claimsEvent(),
    );
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'invalid-state');
    assert.equal(result.state, null);
  }

  for (const invalidEvent of [
    { ...claimsEvent(), extra: true },
    { ...claimsEvent(), type: 'unknown-event' },
    {
      idempotencyKey: 'missing-claims-event-01',
      occurredAtMs: startedAtMs + 100,
      type: 'record-provisional-claims',
    },
  ]) {
    const result = transitionVideoProductionHandoff(valid, invalidEvent);
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'invalid-event');
  }
});

test('timestamps are finite, non-negative, and non-regressing', () => {
  for (const occurredAtMs of [
    -1,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    1.5,
  ]) {
    assert.equal(
      transitionVideoProductionHandoff(
        null,
        stageEvent({ occurredAtMs }),
      ).accepted,
      false,
    );
  }

  const staged = acceptedState(null, stageEvent());
  const regression = transitionVideoProductionHandoff(
    staged,
    claimsEvent({ occurredAtMs: startedAtMs - 1 }),
  );
  assert.equal(regression.accepted, false);
  assert.equal(regression.reason, 'timestamp-regression');

  const invalidState = structuredClone(staged);
  invalidState.lastEventAtMs = Number.NaN;
  assert.equal(validateVideoProductionHandoffState(invalidState), false);
});

test('idempotency replay is deterministic and changed content conflicts', () => {
  const event = claimsEvent();
  const staged = acceptedState(null, stageEvent());
  const first = transitionVideoProductionHandoff(staged, event);
  const sameFromSameState = transitionVideoProductionHandoff(
    staged,
    structuredClone(event),
  );
  assert.deepEqual(sameFromSameState, first);

  const replay = transitionVideoProductionHandoff(
    first.state,
    structuredClone(event),
  );
  assert.equal(replay.accepted, true);
  assert.equal(replay.replayed, true);
  assert.strictEqual(replay.state, first.state);

  const conflict = transitionVideoProductionHandoff(first.state, {
    ...event,
    claims: {
      ...claims(),
      clip: {
        ...claims().clip,
        byteCount: claims().clip.byteCount + 1,
      },
    },
  });
  assert.equal(conflict.accepted, false);
  assert.equal(conflict.reason, 'idempotency-key-conflict');
  assert.strictEqual(conflict.state, first.state);
});

test('M5-VP-04e source is dependency-free and contains no runtime operations', async () => {
  const source = await readFile(
    new URL('../src/video/videoProductionHandoff.ts', import.meta.url),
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
    /\b(?:move|copy|upload|deleteFile|unlink|createPost|insertPost)\s*\(/i,
  );
  assert.doesNotMatch(source, /postCreated:\s*true/);
  assert.doesNotMatch(source, /uploadPerformed:\s*true/);
  assert.doesNotMatch(
    source,
    /storageAction:\s*['"](?:move|copy|upload|delete)['"]/i,
  );
});
