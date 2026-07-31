export const VIDEO_ORPHAN_AFTER_MS = 30 * 60 * 1_000;
export const VIDEO_FAILED_DELETE_WITHIN_MS = 60 * 60 * 1_000;
export const VIDEO_ORPHAN_DELETE_WITHIN_MS = 24 * 60 * 60 * 1_000;

export type VideoObjectIdentity = {
  objectKey: string;
};

export type VideoServerIssuedJobIdentity = {
  clip: VideoObjectIdentity;
  idempotencyScope: string;
  issuedBy: 'authenticated-server-orchestration';
  thumbnail: VideoObjectIdentity;
};

export type VideoProvisionalObjectClaim = {
  byteCount: number;
  sha256: string;
};

export type VideoQuarantineJobContract = {
  identity: VideoServerIssuedJobIdentity;
  provisionalClaims: {
    clip: VideoProvisionalObjectClaim;
    thumbnail: VideoProvisionalObjectClaim;
  };
};

export type VideoInspectionPolicy = {
  maxBytes: number;
};

export type VideoWorkerClipEvidence = {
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
  recalculatedByteCount: number;
  recalculatedSha256: string;
  signature: {
    ftypPresent: true;
    matchesMime: true;
    mp4Compatible: true;
  };
  sourceAudioPresent: boolean;
  durationMs: number;
  videoCodec: 'h264';
};

export type VideoWorkerThumbnailEvidence = {
  correspondsToClip: true;
  format: 'jpeg';
  identity: VideoObjectIdentity;
  inspectedBy: 'isolated-media-worker';
  longEdge: number;
  malformedFileCheckPassed: true;
  metadataFree: true;
  metadataInspectionPassed: true;
  orientationApplied: true;
  recalculatedByteCount: number;
  recalculatedSha256: string;
  shortEdge: number;
  signatureMatches: true;
};

export type VideoWorkerInspectionEvidence = {
  clip: VideoWorkerClipEvidence;
  thumbnail: VideoWorkerThumbnailEvidence;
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
  inspectionPolicy: VideoInspectionPolicy | null;
  jobContract: VideoQuarantineJobContract;
  lastProgressAtMs: number;
  m5Passed: false;
  postCreated: false;
  receipts: readonly IdempotencyReceipt[];
  sourceAudioPresent: boolean;
  status: VideoQuarantineLifecycleStatus;
  storageAction: 'none';
  videoFeatureEnabled: false;
  workerEvidence: VideoWorkerInspectionEvidence | null;
};

export type VideoQuarantineLifecycleEvent =
  | {
      idempotencyKey: string;
      jobContract: VideoQuarantineJobContract;
      occurredAtMs: number;
      sourceAudioPresent: boolean;
      type: 'quarantine';
    }
  | {
      idempotencyKey: string;
      jobIdentity: VideoServerIssuedJobIdentity;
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

export type VideoObjectDeletionEvidence = {
  deletionAttempted: true;
  deletionSucceeded: true;
  identity: VideoObjectIdentity;
  objectExists: false;
  residueByteCount: 0;
  residueObjectCount: 0;
};

export type VideoDeletionEvidence = {
  clip: VideoObjectDeletionEvidence;
  thumbnail: VideoObjectDeletionEvidence;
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
        | 'cleanup-deadline-exceeded'
        | 'idempotency-key-conflict'
        | 'invalid-cleanup-evidence'
        | 'invalid-event'
        | 'invalid-state'
        | 'invalid-transition'
        | 'orphan-threshold-not-met'
        | 'timestamp-regression';
      state: VideoQuarantineLifecycleState | null;
    };

const objectIdentityKeys = ['objectKey'] as const;
const jobIdentityKeys = [
  'clip',
  'idempotencyScope',
  'issuedBy',
  'thumbnail',
] as const;
const provisionalClaimKeys = ['byteCount', 'sha256'] as const;
const provisionalClaimsKeys = ['clip', 'thumbnail'] as const;
const jobContractKeys = ['identity', 'provisionalClaims'] as const;
const policyKeys = ['maxBytes'] as const;
const signatureKeys = [
  'ftypPresent',
  'matchesMime',
  'mp4Compatible',
] as const;
const colorKeys = ['dynamicRange', 'matrix', 'primaries', 'transfer'] as const;
const clipEvidenceKeys = [
  'aspectRatioPreserved',
  'audioCodec',
  'audioPresent',
  'color',
  'displayHeight',
  'displayMatchesEncoded',
  'displayWidth',
  'durationMs',
  'identity',
  'inspectedBy',
  'malformedFileCheckPassed',
  'metadataFree',
  'metadataInspectionPassed',
  'mimeType',
  'noUpscaleVerified',
  'orientationApplied',
  'recalculatedByteCount',
  'recalculatedSha256',
  'signature',
  'sourceAudioPresent',
  'videoCodec',
] as const;
const thumbnailEvidenceKeys = [
  'correspondsToClip',
  'format',
  'identity',
  'inspectedBy',
  'longEdge',
  'malformedFileCheckPassed',
  'metadataFree',
  'metadataInspectionPassed',
  'orientationApplied',
  'recalculatedByteCount',
  'recalculatedSha256',
  'shortEdge',
  'signatureMatches',
] as const;
const inspectionEvidenceKeys = ['clip', 'thumbnail'] as const;
const objectDeletionEvidenceKeys = [
  'deletionAttempted',
  'deletionSucceeded',
  'identity',
  'objectExists',
  'residueByteCount',
  'residueObjectCount',
] as const;
const deletionEvidenceKeys = ['clip', 'thumbnail'] as const;
const quarantineEventKeys = [
  'idempotencyKey',
  'jobContract',
  'occurredAtMs',
  'sourceAudioPresent',
  'type',
] as const;
const identityEventKeys = [
  'idempotencyKey',
  'jobIdentity',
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
  'inspectionPolicy',
  'jobContract',
  'lastProgressAtMs',
  'm5Passed',
  'postCreated',
  'receipts',
  'sourceAudioPresent',
  'status',
  'storageAction',
  'videoFeatureEnabled',
  'workerEvidence',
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
  return hasExactKeys(value, objectIdentityKeys) && isSafeObjectKey(value.objectKey);
}

export function validateVideoQuarantineLifecycleState(
  value: unknown,
): value is VideoQuarantineLifecycleState {
  if (!hasExactKeys(value, stateKeys)) return false;
  if (
    !validateJobContract(value.jobContract) ||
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

  if (expected.inspection === 'complete') {
    if (
      !validatePolicy(value.inspectionPolicy) ||
      !inspectionPasses(
        value.jobContract,
        value.sourceAudioPresent,
        value.inspectionPolicy,
        value.workerEvidence,
      )
    ) {
      return false;
    }
  } else if (value.inspectionPolicy !== null || value.workerEvidence !== null) {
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
        value.cleanup.deletionCompletedAtMs <= value.cleanup.deleteDueAtMs &&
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
    !validateJobContract(value.jobContract) ||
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
      inspectionPolicy: null,
      jobContract: value.jobContract,
      lastProgressAtMs: value.occurredAtMs,
      receipts: [makeReceipt(value.idempotencyKey, fingerprint)],
      sourceAudioPresent: value.sourceAudioPresent,
      status: 'quarantined',
      workerEvidence: null,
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
  if (!sameJobIdentity(state.jobContract.identity, event.jobIdentity)) {
    return rejected(state, 'invalid-transition');
  }
  if (event.occurredAtMs < state.lastProgressAtMs) {
    return rejected(state, 'timestamp-regression');
  }

  return accepted(
    makeState({
      ...state,
      lastProgressAtMs: event.occurredAtMs,
      receipts: addReceipt(state, event.idempotencyKey, fingerprint),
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
  if (
    !validatePolicy(event.policy) ||
    !inspectionPasses(
      state.jobContract,
      state.sourceAudioPresent,
      event.policy,
      event.evidence,
    )
  ) {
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
      inspectionPolicy: event.policy,
      lastProgressAtMs: event.occurredAtMs,
      receipts,
      status: 'promotion-ready',
      workerEvidence: event.evidence,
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
  if (!sameJobIdentity(state.jobContract.identity, event.jobIdentity)) {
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
      receipts: addReceipt(state, event.idempotencyKey, fingerprint),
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
  if (!sameJobIdentity(state.jobContract.identity, event.jobIdentity)) {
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
  if (!sameJobIdentity(state.jobContract.identity, event.jobIdentity)) {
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
  if (value.occurredAtMs > state.cleanup.deleteDueAtMs) {
    return rejected(state, 'cleanup-deadline-exceeded');
  }
  if (
    !validateDeletionEvidence(value.evidence) ||
    !sameIdentity(
      state.jobContract.identity.clip,
      value.evidence.clip.identity,
    ) ||
    !sameIdentity(
      state.jobContract.identity.thumbnail,
      value.evidence.thumbnail.identity,
    )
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
      receipts: addReceipt(state, value.idempotencyKey, fingerprint),
      status: 'deleted',
    }),
  );
}

function inspectionPasses(
  contract: VideoQuarantineJobContract,
  sourceAudioPresent: boolean,
  policy: unknown,
  evidence: unknown,
): evidence is VideoWorkerInspectionEvidence {
  if (
    !validatePolicy(policy) ||
    !validateInspectionEvidence(evidence) ||
    !sameIdentity(contract.identity.clip, evidence.clip.identity) ||
    !sameIdentity(contract.identity.thumbnail, evidence.thumbnail.identity) ||
    evidence.clip.recalculatedSha256 !==
      contract.provisionalClaims.clip.sha256 ||
    evidence.clip.recalculatedByteCount !==
      contract.provisionalClaims.clip.byteCount ||
    evidence.thumbnail.recalculatedSha256 !==
      contract.provisionalClaims.thumbnail.sha256 ||
    evidence.thumbnail.recalculatedByteCount !==
      contract.provisionalClaims.thumbnail.byteCount
  ) {
    return false;
  }

  const clip = evidence.clip;
  const thumbnail = evidence.thumbnail;
  const longEdge = Math.max(clip.displayWidth, clip.displayHeight);
  const shortEdge = Math.min(clip.displayWidth, clip.displayHeight);
  const validAudio = sourceAudioPresent
    ? clip.sourceAudioPresent === true &&
      clip.audioPresent === true &&
      clip.audioCodec === 'aac'
    : clip.sourceAudioPresent === false &&
      clip.audioPresent === false &&
      clip.audioCodec === 'none';

  return (
    clip.inspectedBy === 'isolated-media-worker' &&
    clip.recalculatedByteCount <= policy.maxBytes &&
    clip.durationMs >= 1_000 &&
    clip.durationMs <= 5_000 &&
    clip.mimeType === 'video/mp4' &&
    clip.signature.ftypPresent === true &&
    clip.signature.matchesMime === true &&
    clip.signature.mp4Compatible === true &&
    clip.videoCodec === 'h264' &&
    validAudio &&
    longEdge <= 960 &&
    shortEdge <= 540 &&
    clip.orientationApplied === true &&
    clip.displayMatchesEncoded === true &&
    clip.aspectRatioPreserved === true &&
    clip.noUpscaleVerified === true &&
    clip.color.dynamicRange === 'sdr' &&
    clip.color.primaries === 'bt709' &&
    clip.color.transfer === 'bt709' &&
    clip.color.matrix === 'bt709' &&
    clip.metadataInspectionPassed === true &&
    clip.metadataFree === true &&
    clip.malformedFileCheckPassed === true &&
    thumbnail.inspectedBy === 'isolated-media-worker' &&
    thumbnail.format === 'jpeg' &&
    thumbnail.signatureMatches === true &&
    thumbnail.longEdge >= thumbnail.shortEdge &&
    thumbnail.longEdge <= 512 &&
    thumbnail.orientationApplied === true &&
    thumbnail.metadataInspectionPassed === true &&
    thumbnail.metadataFree === true &&
    thumbnail.malformedFileCheckPassed === true &&
    thumbnail.correspondsToClip === true
  );
}

function validateInspectionEvidence(
  value: unknown,
): value is VideoWorkerInspectionEvidence {
  return (
    hasExactKeys(value, inspectionEvidenceKeys) &&
    validateClipEvidence(value.clip) &&
    validateThumbnailEvidence(value.thumbnail)
  );
}

function validateClipEvidence(value: unknown): value is VideoWorkerClipEvidence {
  return (
    hasExactKeys(value, clipEvidenceKeys) &&
    validateVideoObjectIdentity(value.identity) &&
    isPositiveSafeInteger(value.recalculatedByteCount) &&
    isLowercaseSha256(value.recalculatedSha256) &&
    isPositiveSafeInteger(value.durationMs) &&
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
    value.color.matrix === 'bt709'
  );
}

function validateThumbnailEvidence(
  value: unknown,
): value is VideoWorkerThumbnailEvidence {
  return (
    hasExactKeys(value, thumbnailEvidenceKeys) &&
    validateVideoObjectIdentity(value.identity) &&
    isPositiveSafeInteger(value.recalculatedByteCount) &&
    isLowercaseSha256(value.recalculatedSha256) &&
    value.inspectedBy === 'isolated-media-worker' &&
    value.format === 'jpeg' &&
    value.signatureMatches === true &&
    isPositiveSafeInteger(value.longEdge) &&
    isPositiveSafeInteger(value.shortEdge) &&
    value.orientationApplied === true &&
    value.metadataInspectionPassed === true &&
    value.metadataFree === true &&
    value.malformedFileCheckPassed === true &&
    value.correspondsToClip === true
  );
}

function validatePolicy(value: unknown): value is VideoInspectionPolicy {
  return hasExactKeys(value, policyKeys) && isPositiveSafeInteger(value.maxBytes);
}

function validateJobContract(
  value: unknown,
): value is VideoQuarantineJobContract {
  return (
    hasExactKeys(value, jobContractKeys) &&
    validateJobIdentity(value.identity) &&
    hasExactKeys(value.provisionalClaims, provisionalClaimsKeys) &&
    validateProvisionalClaim(value.provisionalClaims.clip) &&
    validateProvisionalClaim(value.provisionalClaims.thumbnail)
  );
}

function validateJobIdentity(
  value: unknown,
): value is VideoServerIssuedJobIdentity {
  return (
    hasExactKeys(value, jobIdentityKeys) &&
    validateVideoObjectIdentity(value.clip) &&
    validateVideoObjectIdentity(value.thumbnail) &&
    value.clip.objectKey !== value.thumbnail.objectKey &&
    value.issuedBy === 'authenticated-server-orchestration' &&
    isIdempotencyKey(value.idempotencyScope)
  );
}

function validateProvisionalClaim(
  value: unknown,
): value is VideoProvisionalObjectClaim {
  return (
    hasExactKeys(value, provisionalClaimKeys) &&
    isPositiveSafeInteger(value.byteCount) &&
    isLowercaseSha256(value.sha256)
  );
}

function validateDeletionEvidence(
  value: unknown,
): value is VideoDeletionEvidence {
  return (
    hasExactKeys(value, deletionEvidenceKeys) &&
    validateObjectDeletionEvidence(value.clip) &&
    validateObjectDeletionEvidence(value.thumbnail) &&
    value.clip.identity.objectKey !== value.thumbnail.identity.objectKey
  );
}

function validateObjectDeletionEvidence(
  value: unknown,
): value is VideoObjectDeletionEvidence {
  return (
    hasExactKeys(value, objectDeletionEvidenceKeys) &&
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
  jobIdentity: VideoServerIssuedJobIdentity;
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
    !validateJobIdentity(value.jobIdentity) ||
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
    inspectionPolicy: null,
    lastProgressAtMs: occurredAtMs,
    receipts,
    status: trigger === 'orphan' ? 'orphaned' : 'deletion-queued',
    workerEvidence: null,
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
    cleanup: value.cleanup === null ? null : { ...value.cleanup },
    inspectionPolicy:
      value.inspectionPolicy === null ? null : { ...value.inspectionPolicy },
    jobContract: copyJobContract(value.jobContract),
    m5Passed: false,
    postCreated: false,
    receipts: value.receipts.map((receipt) => ({ ...receipt })),
    storageAction: 'none',
    videoFeatureEnabled: false,
    workerEvidence:
      value.workerEvidence === null
        ? null
        : copyWorkerEvidence(value.workerEvidence),
  });
}

function copyJobContract(
  value: VideoQuarantineJobContract,
): VideoQuarantineJobContract {
  return {
    identity: {
      clip: { ...value.identity.clip },
      idempotencyScope: value.identity.idempotencyScope,
      issuedBy: value.identity.issuedBy,
      thumbnail: { ...value.identity.thumbnail },
    },
    provisionalClaims: {
      clip: { ...value.provisionalClaims.clip },
      thumbnail: { ...value.provisionalClaims.thumbnail },
    },
  };
}

function copyWorkerEvidence(
  value: VideoWorkerInspectionEvidence,
): VideoWorkerInspectionEvidence {
  return {
    clip: {
      ...value.clip,
      color: { ...value.clip.color },
      identity: { ...value.clip.identity },
      signature: { ...value.clip.signature },
    },
    thumbnail: {
      ...value.thumbnail,
      identity: { ...value.thumbnail.identity },
    },
  };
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
  inspection: 'complete' | 'none';
} | null {
  switch (status) {
    case 'quarantined':
    case 'queued':
    case 'validating':
      return {
        access: 'worker-only',
        assetStatus: 'none',
        cleanup: 'none',
        inspection: 'none',
      };
    case 'promotion-ready':
      return {
        access: 'worker-only',
        assetStatus: 'promotion-ready',
        cleanup: 'none',
        inspection: 'complete',
      };
    case 'ready':
      return {
        access: 'private-asset',
        assetStatus: 'ready',
        cleanup: 'none',
        inspection: 'complete',
      };
    case 'deletion-queued':
    case 'orphaned':
      return {
        access: 'denied',
        assetStatus: 'none',
        cleanup: 'pending',
        inspection: 'none',
      };
    case 'deleted':
      return {
        access: 'deleted',
        assetStatus: 'none',
        cleanup: 'pending',
        inspection: 'none',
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
  return left.objectKey === right.objectKey;
}

function sameJobIdentity(
  left: VideoServerIssuedJobIdentity,
  right: VideoServerIssuedJobIdentity,
): boolean {
  return (
    sameIdentity(left.clip, right.clip) &&
    left.idempotencyScope === right.idempotencyScope &&
    left.issuedBy === right.issuedBy &&
    sameIdentity(left.thumbnail, right.thumbnail)
  );
}

function isSafeObjectKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^video-quarantine\/[a-f0-9]{64}$/.test(value)
  );
}

function isLowercaseSha256(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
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
