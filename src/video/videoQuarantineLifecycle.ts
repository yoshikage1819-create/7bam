export const VIDEO_ORPHAN_AFTER_MS = 30 * 60 * 1_000;
export const VIDEO_FAILED_DELETE_WITHIN_MS = 60 * 60 * 1_000;
export const VIDEO_ORPHAN_DELETE_WITHIN_MS = 24 * 60 * 60 * 1_000;

export type VideoObjectIdentity = {
  byteCount: number;
  objectKey: string;
  sha256: string;
};

export type VideoInspectionPolicy = {
  maxBytes: number;
};

export type VideoWorkerInspectionEvidence = {
  actualByteCount: number;
  actualDurationMs: number;
  aspectRatioPreserved: true;
  audioCodec: 'aac' | 'none';
  audioPresent: boolean;
  color: {
    dynamicRange: 'sdr';
    matrix: 'bt709';
    primaries: 'bt709';
    transfer: 'bt709';
  };
  displayHeight: number;
  displayMatchesEncoded: true;
  displayWidth: number;
  identity: VideoObjectIdentity;
  inspectedBy: 'isolated-media-worker';
  malformedFileCheckPassed: true;
  metadataFree: true;
  metadataInspectionPassed: true;
  mimeType: 'video/mp4';
  noUpscaleVerified: true;
  orientationApplied: true;
  signature: {
    ftypPresent: true;
    matchesMime: true;
    mp4Compatible: true;
  };
  sourceAudioPresent: boolean;
  thumbnail: {
    correspondsToVideo: true;
    format: 'jpeg';
    longEdge: number;
    metadataFree: true;
    metadataInspectionPassed: true;
    orientationApplied: true;
    shortEdge: number;
    signatureMatches: true;
  };
  videoCodec: 'h264';
};

export type VideoCleanupPlan = {
  accessDenied: true;
  deleteDueAtMs: number;
  deletionCompletedAtMs: number | null;
  deletionIdempotent: true;
  deletionQueued: true;
  trigger: 'discard' | 'orphan' | 'validation-failure';
  triggeredAtMs: number;
  zeroResidue: boolean;
};

type IdempotencyReceipt = {
  fingerprint: string;
  key: string;
};

export type VideoQuarantineLifecycleStatus =
  | 'quarantined'
  | 'queued'
  | 'validating'
  | 'promotion-ready'
  | 'ready'
  | 'deletion-queued'
  | 'orphaned'
  | 'deleted';

export type VideoQuarantineLifecycleState = {
  access: 'deleted' | 'denied' | 'private-asset' | 'worker-only';
  assetStatus: 'none' | 'promotion-ready' | 'ready';
  cleanup: VideoCleanupPlan | null;
  createdAtMs: number;
  identity: VideoObjectIdentity;
  lastProgressAtMs: number;
  m5Passed: false;
  postCreated: false;
  receipts: readonly IdempotencyReceipt[];
  sourceAudioPresent: boolean;
  status: VideoQuarantineLifecycleStatus;
  storageAction: 'none';
  videoFeatureEnabled: false;
};

export type VideoQuarantineLifecycleEvent =
  | {
      idempotencyKey: string;
      identity: VideoObjectIdentity;
      occurredAtMs: number;
      sourceAudioPresent: boolean;
      type: 'quarantine';
    }
  | {
      idempotencyKey: string;
      identity: VideoObjectIdentity;
      occurredAtMs: number;
      type:
        | 'discard'
        | 'orphan-check'
        | 'promote'
        | 'queue-inspection'
        | 'start-validation';
    }
  | {
      evidence: VideoWorkerInspectionEvidence;
      idempotencyKey: string;
      occurredAtMs: number;
      policy: VideoInspectionPolicy;
      type: 'inspection-result';
    }
  | {
      evidence: VideoDeletionEvidence;
      idempotencyKey: string;
      occurredAtMs: number;
      type: 'deletion-complete';
    };

export type VideoDeletionEvidence = {
  deletionAttempted: true;
  deletionSucceeded: true;
  identity: VideoObjectIdentity;
  objectExists: false;
  residueByteCount: 0;
  residueObjectCount: 0;
};

export type VideoQuarantineTransitionResult =
  | {
      accepted: true;
      replayed: boolean;
      state: VideoQuarantineLifecycleState;
    }
  | {
      accepted: false;
      postCreated: false;
      readyAssetCreated: false;
      reason:
        | 'idempotency-key-conflict'
        | 'invalid-cleanup-evidence'
        | 'invalid-event'
        | 'invalid-state'
        | 'invalid-transition'
        | 'orphan-threshold-not-met'
        | 'timestamp-regression';
      state: VideoQuarantineLifecycleState | null;
    };

const identityKeys = ['byteCount', 'objectKey', 'sha256'] as const;
const policyKeys = ['maxBytes'] as const;
const signatureKeys = [
  'ftypPresent',
  'matchesMime',
  'mp4Compatible',
] as const;
const colorKeys = ['dynamicRange', 'matrix', 'primaries', 'transfer'] as const;
const thumbnailKeys = [
  'correspondsToVideo',
  'format',
  'longEdge',
  'metadataFree',
  'metadataInspectionPassed',
  'orientationApplied',
  'shortEdge',
  'signatureMatches',
] as const;
const inspectionKeys = [
  'actualByteCount',
  'actualDurationMs',
  'aspectRatioPreserved',
  'audioCodec',
  'audioPresent',
  'color',
  'displayHeight',
  'displayMatchesEncoded',
  'displayWidth',
  'identity',
  'inspectedBy',
  'malformedFileCheckPassed',
  'metadataFree',
  'metadataInspectionPassed',
  'mimeType',
  'noUpscaleVerified',
  'orientationApplied',
  'signature',
  'sourceAudioPresent',
  'thumbnail',
  'videoCodec',
] as const;
const deletionEvidenceKeys = [
  'deletionAttempted',
  'deletionSucceeded',
  'identity',
  'objectExists',
  'residueByteCount',
  'residueObjectCount',
] as const;
const quarantineEventKeys = [
  'idempotencyKey',
  'identity',
  'occurredAtMs',
  'sourceAudioPresent',
  'type',
] as const;
const identityEventKeys = [
  'idempotencyKey',
  'identity',
  'occurredAtMs',
  'type',
] as const;
const inspectionEventKeys = [
  'evidence',
  'idempotencyKey',
  'occurredAtMs',
  'policy',
  'type',
] as const;
const deletionEventKeys = [
  'evidence',
  'idempotencyKey',
  'occurredAtMs',
  'type',
] as const;
const stateKeys = [
  'access',
  'assetStatus',
  'cleanup',
  'createdAtMs',
  'identity',
  'lastProgressAtMs',
  'm5Passed',
  'postCreated',
  'receipts',
  'sourceAudioPresent',
  'status',
  'storageAction',
  'videoFeatureEnabled',
] as const;
const cleanupKeys = [
  'accessDenied',
  'deleteDueAtMs',
  'deletionCompletedAtMs',
  'deletionIdempotent',
  'deletionQueued',
  'trigger',
  'triggeredAtMs',
  'zeroResidue',
] as const;
const receiptKeys = ['fingerprint', 'key'] as const;

type InspectionEventEnvelope = {
  evidence: unknown;
  idempotencyKey: string;
  occurredAtMs: number;
  policy: unknown;
  type: 'inspection-result';
};

export function transitionVideoQuarantineLifecycle(
  current: unknown,
  event: unknown,
): VideoQuarantineTransitionResult {
  const state =
    current === null
      ? null
      : validateVideoQuarantineLifecycleState(current)
        ? current
        : null;

  if (current !== null && state === null) {
    return rejected(null, 'invalid-state');
  }
  if (!isRecord(event) || typeof event.type !== 'string') {
    return rejected(state, 'invalid-event');
  }

  switch (event.type) {
    case 'quarantine':
      return applyQuarantine(state, event);
    case 'queue-inspection':
      return applyIdentityEvent(state, event, 'quarantined', 'queued');
    case 'start-validation':
      return applyIdentityEvent(state, event, 'queued', 'validating');
    case 'inspection-result':
      return applyInspection(state, event);
    case 'promote':
      return applyPromotion(state, event);
    case 'discard':
      return applyDiscard(state, event);
    case 'orphan-check':
      return applyOrphanCheck(state, event);
    case 'deletion-complete':
      return applyDeletionCompletion(state, event);
    default:
      return rejected(state, 'invalid-event');
  }
}

export function validateVideoObjectIdentity(
  value: unknown,
): value is VideoObjectIdentity {
  return (
    hasExactKeys(value, identityKeys) &&
    isSafeObjectKey(value.objectKey) &&
    typeof value.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(value.sha256) &&
    isPositiveSafeInteger(value.byteCount)
  );
}

export function validateVideoQuarantineLifecycleState(
  value: unknown,
): value is VideoQuarantineLifecycleState {
  if (!hasExactKeys(value, stateKeys)) return false;
  if (
    !validateVideoObjectIdentity(value.identity) ||
    !isLifecycleTimestamp(value.createdAtMs) ||
    !isLifecycleTimestamp(value.lastProgressAtMs) ||
    value.lastProgressAtMs < value.createdAtMs ||
    value.m5Passed !== false ||
    value.postCreated !== false ||
    value.storageAction !== 'none' ||
    value.videoFeatureEnabled !== false ||
    typeof value.sourceAudioPresent !== 'boolean' ||
    !validateReceipts(value.receipts)
  ) {
    return false;
  }

  const expected = expectedStateShape(value.status);
  if (
    expected === null ||
    value.access !== expected.access ||
    value.assetStatus !== expected.assetStatus
  ) {
    return false;
  }

  if (expected.cleanup === 'none') return value.cleanup === null;
  if (!validateCleanupPlan(value.cleanup)) return false;
  if (
    (value.status === 'deletion-queued' &&
      !['discard', 'validation-failure'].includes(value.cleanup.trigger)) ||
    (value.status === 'orphaned' && value.cleanup.trigger !== 'orphan') ||
    value.cleanup.triggeredAtMs > value.lastProgressAtMs
  ) {
    return false;
  }

  const isDeleted = value.status === 'deleted';
  return isDeleted
    ? value.cleanup.deletionCompletedAtMs !== null &&
        value.cleanup.zeroResidue === true &&
        value.lastProgressAtMs === value.cleanup.deletionCompletedAtMs
    : value.cleanup.deletionCompletedAtMs === null &&
        value.cleanup.zeroResidue === false;
}

function applyQuarantine(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
): VideoQuarantineTransitionResult {
  if (
    !hasExactKeys(value, quarantineEventKeys) ||
    value.type !== 'quarantine' ||
    !validateVideoObjectIdentity(value.identity) ||
    !isIdempotencyKey(value.idempotencyKey) ||
    !isLifecycleTimestamp(value.occurredAtMs) ||
    typeof value.sourceAudioPresent !== 'boolean'
  ) {
    return rejected(state, 'invalid-event');
  }

  const fingerprint = fingerprintEvent(value);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, value.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (state !== null) return rejected(state, 'invalid-transition');

  return accepted(
    makeState({
      access: 'worker-only',
      assetStatus: 'none',
      cleanup: null,
      createdAtMs: value.occurredAtMs,
      identity: value.identity,
      lastProgressAtMs: value.occurredAtMs,
      receipts: [makeReceipt(value.idempotencyKey, fingerprint)],
      sourceAudioPresent: value.sourceAudioPresent,
      status: 'quarantined',
    }),
  );
}

function applyIdentityEvent(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
  requiredStatus: VideoQuarantineLifecycleStatus,
  nextStatus: VideoQuarantineLifecycleStatus,
): VideoQuarantineTransitionResult {
  const event = validateIdentityEvent(value);
  if (!event) return rejected(state, 'invalid-event');
  const fingerprint = fingerprintEvent(event);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, event.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (state === null || state.status !== requiredStatus) {
    return rejected(state, 'invalid-transition');
  }
  if (!sameIdentity(state.identity, event.identity)) {
    return rejected(state, 'invalid-transition');
  }
  if (event.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }

  return accepted(
    makeState({
      ...state,
      lastProgressAtMs: event.occurredAtMs,
      receipts: addReceipt(
        state,
        event.idempotencyKey,
        fingerprint,
      ),
      status: nextStatus,
    }),
  );
}

function applyInspection(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
): VideoQuarantineTransitionResult {
  const event = validateInspectionEnvelope(value);
  if (!event) return rejected(state, 'invalid-event');
  const fingerprint = fingerprintEvent(event);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, event.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (state === null || state.status !== 'validating') {
    return rejected(state, 'invalid-transition');
  }
  if (event.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }

  const receipts = addReceipt(state, event.idempotencyKey, fingerprint);
  if (!inspectionPasses(state, event.policy, event.evidence)) {
    return accepted(
      makeCleanupState(
        state,
        'validation-failure',
        event.occurredAtMs,
        receipts,
      ),
    );
  }

  return accepted(
    makeState({
      ...state,
      access: 'worker-only',
      assetStatus: 'promotion-ready',
      cleanup: null,
      lastProgressAtMs: event.occurredAtMs,
      receipts,
      status: 'promotion-ready',
    }),
  );
}

function applyPromotion(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
): VideoQuarantineTransitionResult {
  const event = validateIdentityEvent(value);
  if (!event) return rejected(state, 'invalid-event');
  const fingerprint = fingerprintEvent(event);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, event.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (state === null || state.status !== 'promotion-ready') {
    return rejected(state, 'invalid-transition');
  }
  if (!sameIdentity(state.identity, event.identity)) {
    return rejected(state, 'invalid-transition');
  }
  if (event.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }

  return accepted(
    makeState({
      ...state,
      access: 'private-asset',
      assetStatus: 'ready',
      lastProgressAtMs: event.occurredAtMs,
      receipts: addReceipt(
        state,
        event.idempotencyKey,
        fingerprint,
      ),
      status: 'ready',
    }),
  );
}

function applyDiscard(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
): VideoQuarantineTransitionResult {
  const event = validateIdentityEvent(value);
  if (!event) return rejected(state, 'invalid-event');
  const fingerprint = fingerprintEvent(event);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, event.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (
    state === null ||
    !['quarantined', 'queued', 'validating', 'promotion-ready'].includes(
      state.status,
    )
  ) {
    return rejected(state, 'invalid-transition');
  }
  if (!sameIdentity(state.identity, event.identity)) {
    return rejected(state, 'invalid-transition');
  }
  if (event.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }

  return accepted(
    makeCleanupState(
      state,
      'discard',
      event.occurredAtMs,
      addReceipt(state, event.idempotencyKey, fingerprint),
    ),
  );
}

function applyOrphanCheck(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
): VideoQuarantineTransitionResult {
  const event = validateIdentityEvent(value);
  if (!event) return rejected(state, 'invalid-event');
  const fingerprint = fingerprintEvent(event);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, event.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (
    state === null ||
    !['quarantined', 'queued', 'validating', 'promotion-ready'].includes(
      state.status,
    )
  ) {
    return rejected(state, 'invalid-transition');
  }
  if (!sameIdentity(state.identity, event.identity)) {
    return rejected(state, 'invalid-transition');
  }
  if (event.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }
  if (event.occurredAtMs - state.lastProgressAtMs < VIDEO_ORPHAN_AFTER_MS) {
    return rejected(state, 'orphan-threshold-not-met');
  }

  return accepted(
    makeCleanupState(
      state,
      'orphan',
      event.occurredAtMs,
      addReceipt(state, event.idempotencyKey, fingerprint),
    ),
  );
}

function applyDeletionCompletion(
  state: VideoQuarantineLifecycleState | null,
  value: Record<string, unknown>,
): VideoQuarantineTransitionResult {
  if (
    !hasExactKeys(value, deletionEventKeys) ||
    value.type !== 'deletion-complete' ||
    !isIdempotencyKey(value.idempotencyKey) ||
    !isLifecycleTimestamp(value.occurredAtMs)
  ) {
    return rejected(state, 'invalid-event');
  }
  const fingerprint = fingerprintEvent(value);
  if (fingerprint === null) return rejected(state, 'invalid-event');
  const replay = checkReceipt(state, value.idempotencyKey, fingerprint);
  if (replay) return replay;
  if (
    state === null ||
    !['deletion-queued', 'orphaned'].includes(state.status) ||
    state.cleanup === null
  ) {
    return rejected(state, 'invalid-transition');
  }
  if (value.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }
  if (
    !validateDeletionEvidence(value.evidence) ||
    !sameIdentity(state.identity, value.evidence.identity)
  ) {
    return rejected(state, 'invalid-cleanup-evidence');
  }

  return accepted(
    makeState({
      ...state,
      access: 'deleted',
      assetStatus: 'none',
      cleanup: {
        ...state.cleanup,
        deletionCompletedAtMs: value.occurredAtMs,
        zeroResidue: true,
      },
      lastProgressAtMs: value.occurredAtMs,
      receipts: addReceipt(
        state,
        value.idempotencyKey,
        fingerprint,
      ),
      status: 'deleted',
    }),
  );
}

function inspectionPasses(
  state: VideoQuarantineLifecycleState,
  policy: unknown,
  evidence: unknown,
): evidence is VideoWorkerInspectionEvidence {
  if (
    !validatePolicy(policy) ||
    !validateInspectionEvidence(evidence) ||
    !sameIdentity(state.identity, evidence.identity)
  ) {
    return false;
  }

  const longEdge = Math.max(evidence.displayWidth, evidence.displayHeight);
  const shortEdge = Math.min(evidence.displayWidth, evidence.displayHeight);
  const validAudio = state.sourceAudioPresent
    ? evidence.sourceAudioPresent === true &&
      evidence.audioPresent === true &&
      evidence.audioCodec === 'aac'
    : evidence.sourceAudioPresent === false &&
      evidence.audioPresent === false &&
      evidence.audioCodec === 'none';

  return (
    evidence.inspectedBy === 'isolated-media-worker' &&
    evidence.actualByteCount === state.identity.byteCount &&
    evidence.actualByteCount <= policy.maxBytes &&
    evidence.actualDurationMs >= 1_000 &&
    evidence.actualDurationMs <= 5_000 &&
    evidence.mimeType === 'video/mp4' &&
    evidence.signature.ftypPresent === true &&
    evidence.signature.matchesMime === true &&
    evidence.signature.mp4Compatible === true &&
    evidence.videoCodec === 'h264' &&
    validAudio &&
    longEdge <= 960 &&
    shortEdge <= 540 &&
    evidence.orientationApplied === true &&
    evidence.displayMatchesEncoded === true &&
    evidence.aspectRatioPreserved === true &&
    evidence.noUpscaleVerified === true &&
    evidence.color.dynamicRange === 'sdr' &&
    evidence.color.primaries === 'bt709' &&
    evidence.color.transfer === 'bt709' &&
    evidence.color.matrix === 'bt709' &&
    evidence.metadataInspectionPassed === true &&
    evidence.metadataFree === true &&
    evidence.malformedFileCheckPassed === true &&
    evidence.thumbnail.format === 'jpeg' &&
    evidence.thumbnail.signatureMatches === true &&
    evidence.thumbnail.longEdge >= evidence.thumbnail.shortEdge &&
    evidence.thumbnail.longEdge <= 512 &&
    evidence.thumbnail.orientationApplied === true &&
    evidence.thumbnail.metadataInspectionPassed === true &&
    evidence.thumbnail.metadataFree === true &&
    evidence.thumbnail.correspondsToVideo === true
  );
}

function validateInspectionEvidence(
  value: unknown,
): value is VideoWorkerInspectionEvidence {
  return (
    hasExactKeys(value, inspectionKeys) &&
    validateVideoObjectIdentity(value.identity) &&
    isPositiveSafeInteger(value.actualByteCount) &&
    isPositiveSafeInteger(value.actualDurationMs) &&
    typeof value.audioPresent === 'boolean' &&
    (value.audioCodec === 'aac' || value.audioCodec === 'none') &&
    typeof value.sourceAudioPresent === 'boolean' &&
    isPositiveSafeInteger(value.displayWidth) &&
    isPositiveSafeInteger(value.displayHeight) &&
    value.inspectedBy === 'isolated-media-worker' &&
    value.mimeType === 'video/mp4' &&
    value.videoCodec === 'h264' &&
    value.orientationApplied === true &&
    value.displayMatchesEncoded === true &&
    value.aspectRatioPreserved === true &&
    value.noUpscaleVerified === true &&
    value.metadataInspectionPassed === true &&
    value.metadataFree === true &&
    value.malformedFileCheckPassed === true &&
    hasExactKeys(value.signature, signatureKeys) &&
    value.signature.ftypPresent === true &&
    value.signature.matchesMime === true &&
    value.signature.mp4Compatible === true &&
    hasExactKeys(value.color, colorKeys) &&
    value.color.dynamicRange === 'sdr' &&
    value.color.primaries === 'bt709' &&
    value.color.transfer === 'bt709' &&
    value.color.matrix === 'bt709' &&
    hasExactKeys(value.thumbnail, thumbnailKeys) &&
    value.thumbnail.format === 'jpeg' &&
    value.thumbnail.signatureMatches === true &&
    isPositiveSafeInteger(value.thumbnail.longEdge) &&
    isPositiveSafeInteger(value.thumbnail.shortEdge) &&
    value.thumbnail.orientationApplied === true &&
    value.thumbnail.metadataInspectionPassed === true &&
    value.thumbnail.metadataFree === true &&
    value.thumbnail.correspondsToVideo === true
  );
}

function validatePolicy(value: unknown): value is VideoInspectionPolicy {
  return (
    hasExactKeys(value, policyKeys) &&
    isPositiveSafeInteger(value.maxBytes)
  );
}

function validateDeletionEvidence(
  value: unknown,
): value is VideoDeletionEvidence {
  return (
    hasExactKeys(value, deletionEvidenceKeys) &&
    validateVideoObjectIdentity(value.identity) &&
    value.deletionAttempted === true &&
    value.deletionSucceeded === true &&
    value.objectExists === false &&
    value.residueByteCount === 0 &&
    value.residueObjectCount === 0
  );
}

function validateIdentityEvent(
  value: Record<string, unknown>,
): {
  idempotencyKey: string;
  identity: VideoObjectIdentity;
  occurredAtMs: number;
  type:
    | 'discard'
    | 'orphan-check'
    | 'promote'
    | 'queue-inspection'
    | 'start-validation';
} | null {
  if (
    !hasExactKeys(value, identityEventKeys) ||
    ![
      'discard',
      'orphan-check',
      'promote',
      'queue-inspection',
      'start-validation',
    ].includes(typeof value.type === 'string' ? value.type : '') ||
    !validateVideoObjectIdentity(value.identity) ||
    !isIdempotencyKey(value.idempotencyKey) ||
    !isLifecycleTimestamp(value.occurredAtMs)
  ) {
    return null;
  }
  return value as ReturnType<typeof validateIdentityEvent> & object;
}

function validateInspectionEnvelope(
  value: Record<string, unknown>,
): InspectionEventEnvelope | null {
  if (
    !hasExactKeys(value, inspectionEventKeys) ||
    value.type !== 'inspection-result' ||
    !isIdempotencyKey(value.idempotencyKey) ||
    !isLifecycleTimestamp(value.occurredAtMs)
  ) {
    return null;
  }
  return value as InspectionEventEnvelope;
}

function makeCleanupState(
  state: VideoQuarantineLifecycleState,
  trigger: VideoCleanupPlan['trigger'],
  occurredAtMs: number,
  receipts: readonly IdempotencyReceipt[],
): VideoQuarantineLifecycleState {
  const windowMs =
    trigger === 'orphan'
      ? VIDEO_ORPHAN_DELETE_WITHIN_MS
      : VIDEO_FAILED_DELETE_WITHIN_MS;
  return makeState({
    ...state,
    access: 'denied',
    assetStatus: 'none',
    cleanup: {
      accessDenied: true,
      deleteDueAtMs: occurredAtMs + windowMs,
      deletionCompletedAtMs: null,
      deletionIdempotent: true,
      deletionQueued: true,
      trigger,
      triggeredAtMs: occurredAtMs,
      zeroResidue: false,
    },
    lastProgressAtMs: occurredAtMs,
    receipts,
    status: trigger === 'orphan' ? 'orphaned' : 'deletion-queued',
  });
}

function makeState(
  value: Omit<
    VideoQuarantineLifecycleState,
    'm5Passed' | 'postCreated' | 'storageAction' | 'videoFeatureEnabled'
  > &
    Partial<
      Pick<
        VideoQuarantineLifecycleState,
        'm5Passed' | 'postCreated' | 'storageAction' | 'videoFeatureEnabled'
      >
    >,
): VideoQuarantineLifecycleState {
  return deepFreeze({
    ...value,
    identity: { ...value.identity },
    m5Passed: false,
    postCreated: false,
    receipts: value.receipts.map((receipt) => ({ ...receipt })),
    storageAction: 'none',
    videoFeatureEnabled: false,
  });
}

function accepted(
  state: VideoQuarantineLifecycleState,
  replayed = false,
): VideoQuarantineTransitionResult {
  return Object.freeze({ accepted: true, replayed, state });
}

function rejected(
  state: VideoQuarantineLifecycleState | null,
  reason: Extract<
    VideoQuarantineTransitionResult,
    { accepted: false }
  >['reason'],
): VideoQuarantineTransitionResult {
  return Object.freeze({
    accepted: false,
    postCreated: false,
    readyAssetCreated: false,
    reason,
    state,
  });
}

function checkReceipt(
  state: VideoQuarantineLifecycleState | null,
  key: string,
  fingerprint: string,
): VideoQuarantineTransitionResult | null {
  if (state === null) return null;
  const existing = state.receipts.find((receipt) => receipt.key === key);
  if (!existing) return null;
  return existing.fingerprint === fingerprint
    ? accepted(state, true)
    : rejected(state, 'idempotency-key-conflict');
}

function addReceipt(
  state: VideoQuarantineLifecycleState,
  key: string,
  fingerprint: string,
): readonly IdempotencyReceipt[] {
  return [...state.receipts, makeReceipt(key, fingerprint)];
}

function makeReceipt(key: string, fingerprint: string): IdempotencyReceipt {
  return { fingerprint, key };
}

function validateReceipts(value: unknown): value is readonly IdempotencyReceipt[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 16) {
    return false;
  }
  const keys = new Set<string>();
  for (const receipt of value) {
    if (
      !hasExactKeys(receipt, receiptKeys) ||
      !isIdempotencyKey(receipt.key) ||
      typeof receipt.fingerprint !== 'string' ||
      !/^[0-9a-f]{32}:[1-9][0-9]*$/.test(receipt.fingerprint) ||
      keys.has(receipt.key)
    ) {
      return false;
    }
    keys.add(receipt.key);
  }
  return true;
}

function validateCleanupPlan(value: unknown): value is VideoCleanupPlan {
  if (
    !hasExactKeys(value, cleanupKeys) ||
    value.accessDenied !== true ||
    value.deletionIdempotent !== true ||
    value.deletionQueued !== true ||
    !['discard', 'orphan', 'validation-failure'].includes(
      typeof value.trigger === 'string' ? value.trigger : '',
    ) ||
    !isLifecycleTimestamp(value.triggeredAtMs) ||
    !isLifecycleTimestamp(value.deleteDueAtMs) ||
    typeof value.zeroResidue !== 'boolean' ||
    !(
      value.deletionCompletedAtMs === null ||
      isLifecycleTimestamp(value.deletionCompletedAtMs)
    )
  ) {
    return false;
  }
  const maximumWindow =
    value.trigger === 'orphan'
      ? VIDEO_ORPHAN_DELETE_WITHIN_MS
      : VIDEO_FAILED_DELETE_WITHIN_MS;
  return (
    value.deleteDueAtMs >= value.triggeredAtMs &&
    value.deleteDueAtMs - value.triggeredAtMs <= maximumWindow &&
    (value.deletionCompletedAtMs === null ||
      value.deletionCompletedAtMs >= value.triggeredAtMs)
  );
}

function expectedStateShape(status: unknown): {
  access: VideoQuarantineLifecycleState['access'];
  assetStatus: VideoQuarantineLifecycleState['assetStatus'];
  cleanup: 'none' | 'pending';
} | null {
  switch (status) {
    case 'quarantined':
    case 'queued':
    case 'validating':
      return {
        access: 'worker-only',
        assetStatus: 'none',
        cleanup: 'none',
      };
    case 'promotion-ready':
      return {
        access: 'worker-only',
        assetStatus: 'promotion-ready',
        cleanup: 'none',
      };
    case 'ready':
      return {
        access: 'private-asset',
        assetStatus: 'ready',
        cleanup: 'none',
      };
    case 'deletion-queued':
      return {
        access: 'denied',
        assetStatus: 'none',
        cleanup: 'pending',
      };
    case 'orphaned':
      return {
        access: 'denied',
        assetStatus: 'none',
        cleanup: 'pending',
      };
    case 'deleted':
      return {
        access: 'deleted',
        assetStatus: 'none',
        cleanup: 'pending',
      };
    default:
      return null;
  }
}

function fingerprintEvent(value: unknown): string | null {
  const canonical = canonicalize(value, new Set());
  if (canonical === null || canonical.length === 0 || canonical.length > 20_000) {
    return null;
  }
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  const hashes = seeds.map((seed) => {
    let hash = seed;
    for (let index = 0; index < canonical.length; index += 1) {
      hash ^= canonical.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  });
  return `${hashes.join('')}:${canonical.length}`;
}

function canonicalize(value: unknown, ancestors: Set<object>): string | null {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `s:${JSON.stringify(value)}`;
  if (typeof value === 'boolean') return value ? 'b:1' : 'b:0';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'n:nan';
    if (value === Number.POSITIVE_INFINITY) return 'n:infinity';
    if (value === Number.NEGATIVE_INFINITY) return 'n:-infinity';
    return `n:${Object.is(value, -0) ? '-0' : String(value)}`;
  }
  if (typeof value !== 'object') return null;
  if (ancestors.has(value)) return null;
  ancestors.add(value);

  let result: string | null;
  if (Array.isArray(value)) {
    const items = value.map((item) => canonicalize(item, ancestors));
    result = items.some((item) => item === null)
      ? null
      : `a:[${items.join(',')}]`;
  } else if (isRecord(value)) {
    const entries: string[] = [];
    for (const key of Object.keys(value).sort()) {
      const item = canonicalize(value[key], ancestors);
      if (item === null) {
        result = null;
        ancestors.delete(value);
        return result;
      }
      entries.push(`${JSON.stringify(key)}:${item}`);
    }
    result = `o:{${entries.join(',')}}`;
  } else {
    result = null;
  }
  ancestors.delete(value);
  return result;
}

function sameIdentity(
  left: VideoObjectIdentity,
  right: VideoObjectIdentity,
): boolean {
  return (
    left.objectKey === right.objectKey &&
    left.sha256 === right.sha256 &&
    left.byteCount === right.byteCount
  );
}

function isSafeObjectKey(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 256 ||
    value.startsWith('/') ||
    value.endsWith('/') ||
    value.includes('//')
  ) {
    return false;
  }
  const segments = value.split('/');
  return segments.every(
    (segment) =>
      segment !== '.' &&
      segment !== '..' &&
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(segment),
  );
}

function isIdempotencyKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(value)
  );
}

function isLifecycleTimestamp(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= Number.MAX_SAFE_INTEGER - VIDEO_ORPHAN_DELETE_WITHIN_MS
  );
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys<const Keys extends readonly string[]>(
  value: unknown,
  expected: Keys,
): value is Record<Keys[number], unknown> {
  if (!isRecord(value)) return false;
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  return (
    actual.length === wanted.length &&
    actual.every((key, index) => key === wanted[index])
  );
}

function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}
