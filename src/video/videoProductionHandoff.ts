export const VIDEO_LOCAL_STAGING_MAX_AGE_MS = 24 * 60 * 60 * 1_000;

export type VideoProductionObjectClaim = {
  byteCount: number;
  sha256: string;
};

export type VideoProductionStagingIdentity = {
  clip: {
    localIdentity: string;
    role: 'primary-object';
  };
  manifest: {
    localIdentity: string;
    role: 'local-manifest';
  };
  processingJobIdentity: string;
  thumbnail: {
    localIdentity: string;
    role: 'immutable-derivative';
  };
  videoAssetAggregateIdentity: string;
};

export type VideoProductionServerJob = {
  clipObjectKey: string;
  idempotencyScope: string;
  issuedBy: 'authenticated-server-orchestration';
  processingJobIdentity: string;
  thumbnailObjectKey: string;
};

export type VideoProductionUploadAttempt = {
  actor: 'user';
  attemptIdentity: string;
  automatic: false;
  clip: {
    objectKey: string;
    state: 'pending' | 'receipt-confirmed';
  };
  execution: 'foreground';
  idempotencyScope: string;
  operation: 'initial-upload' | 'retry-upload';
  processingJobIdentity: string;
  thumbnail: {
    objectKey: string;
    state: 'pending' | 'receipt-confirmed';
  };
};

export type VideoProductionReceiptEvidence = {
  attemptIdentity: string;
  confirmedBy: 'authenticated-server-orchestration';
  objectKey: string;
  processingJobIdentity: string;
  receiptIdentity: string;
};

export type VideoProductionAbsenceEvidence = {
  absent: true;
  localIdentity: string;
  residueByteCount: 0;
  residueEntryCount: 0;
};

export type VideoProductionCleanupEvidence = {
  clip: VideoProductionAbsenceEvidence;
  completedAtMs: number;
  manifest: VideoProductionAbsenceEvidence;
  thumbnail: VideoProductionAbsenceEvidence;
};

export type VideoProductionCleanupPlan = {
  completeByMs: number;
  evidence: VideoProductionCleanupEvidence | null;
  requestedAtMs: number;
  targets: {
    clipLocalIdentity: string;
    manifestLocalIdentity: string;
    thumbnailLocalIdentity: string;
  };
  trigger: 'both-receipts' | 'retention-deadline' | 'user-discard';
};

type IdempotencyReceipt = {
  fingerprint: string;
  key: string;
};

export type VideoProductionHandoffStatus =
  | 'staged'
  | 'claims-complete'
  | 'server-job-bound'
  | 'handoff-in-progress'
  | 'receipts-confirmed'
  | 'cleanup-pending'
  | 'cleaned';

export type VideoProductionHandoffState = {
  assetReadiness: 'not-ready';
  cleanup: VideoProductionCleanupPlan | null;
  createdAtMs: number;
  lastEventAtMs: number;
  localPresence: {
    clip: 'absent' | 'present';
    manifest: 'absent' | 'present';
    thumbnail: 'absent' | 'present';
  };
  m5Passed: false;
  postCreated: false;
  provisionalClaims: {
    clip: VideoProductionObjectClaim;
    thumbnail: VideoProductionObjectClaim;
  } | null;
  receipts: {
    clip: VideoProductionReceiptEvidence | null;
    thumbnail: VideoProductionReceiptEvidence | null;
  };
  replayReceipts: readonly IdempotencyReceipt[];
  serverJob: VideoProductionServerJob | null;
  staging: VideoProductionStagingIdentity;
  status: VideoProductionHandoffStatus;
  storageAction: 'none';
  uploadAttempts: readonly VideoProductionUploadAttempt[];
  uploadPerformed: false;
  videoFeatureEnabled: false;
};

export type VideoProductionHandoffTransitionResult =
  | {
      accepted: true;
      replayed: boolean;
      state: VideoProductionHandoffState;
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
        | 'timestamp-regression';
      state: VideoProductionHandoffState | null;
      storageAction: 'none';
      uploadPerformed: false;
    };

const claimKeys = ['byteCount', 'sha256'] as const;
const claimsKeys = ['clip', 'thumbnail'] as const;
const stagingObjectKeys = ['localIdentity', 'role'] as const;
const stagingKeys = [
  'clip',
  'manifest',
  'processingJobIdentity',
  'thumbnail',
  'videoAssetAggregateIdentity',
] as const;
const serverJobKeys = [
  'clipObjectKey',
  'idempotencyScope',
  'issuedBy',
  'processingJobIdentity',
  'thumbnailObjectKey',
] as const;
const attemptObjectKeys = ['objectKey', 'state'] as const;
const attemptKeys = [
  'actor',
  'attemptIdentity',
  'automatic',
  'clip',
  'execution',
  'idempotencyScope',
  'operation',
  'processingJobIdentity',
  'thumbnail',
] as const;
const receiptEvidenceKeys = [
  'attemptIdentity',
  'confirmedBy',
  'objectKey',
  'processingJobIdentity',
  'receiptIdentity',
] as const;
const absenceEvidenceKeys = [
  'absent',
  'localIdentity',
  'residueByteCount',
  'residueEntryCount',
] as const;
const cleanupEvidenceKeys = [
  'clip',
  'completedAtMs',
  'manifest',
  'thumbnail',
] as const;
const cleanupTargetKeys = [
  'clipLocalIdentity',
  'manifestLocalIdentity',
  'thumbnailLocalIdentity',
] as const;
const cleanupKeys = [
  'completeByMs',
  'evidence',
  'requestedAtMs',
  'targets',
  'trigger',
] as const;
const localPresenceKeys = ['clip', 'manifest', 'thumbnail'] as const;
const receiptsKeys = ['clip', 'thumbnail'] as const;
const replayReceiptKeys = ['fingerprint', 'key'] as const;
const stateKeys = [
  'assetReadiness',
  'cleanup',
  'createdAtMs',
  'lastEventAtMs',
  'localPresence',
  'm5Passed',
  'postCreated',
  'provisionalClaims',
  'receipts',
  'replayReceipts',
  'serverJob',
  'staging',
  'status',
  'storageAction',
  'uploadAttempts',
  'uploadPerformed',
  'videoFeatureEnabled',
] as const;

const stageEventKeys = [
  'idempotencyKey',
  'occurredAtMs',
  'sourceKind',
  'staging',
  'type',
] as const;
const claimsEventKeys = [
  'claims',
  'idempotencyKey',
  'occurredAtMs',
  'type',
] as const;
const serverJobEventKeys = [
  'idempotencyKey',
  'occurredAtMs',
  'serverJob',
  'type',
] as const;
const attemptEventKeys = [
  'actor',
  'attemptIdentity',
  'automatic',
  'execution',
  'idempotencyKey',
  'idempotencyScope',
  'occurredAtMs',
  'operation',
  'processingJobIdentity',
  'type',
] as const;
const uploadReceiptEventKeys = [
  'evidence',
  'idempotencyKey',
  'object',
  'occurredAtMs',
  'type',
] as const;
const cleanupRequestEventKeys = [
  'idempotencyKey',
  'occurredAtMs',
  'processingJobIdentity',
  'type',
] as const;
const discardEventKeys = [
  'idempotencyKey',
  'occurredAtMs',
  'processingJobIdentity',
  'requestedBy',
  'type',
] as const;
const cleanupCompleteEventKeys = [
  'evidence',
  'idempotencyKey',
  'occurredAtMs',
  'type',
] as const;

export function transitionVideoProductionHandoff(
  current: unknown,
  event: unknown,
): VideoProductionHandoffTransitionResult {
  const state =
    current === null
      ? null
      : validateVideoProductionHandoffState(current)
        ? current
        : null;

  if (current !== null && state === null) {
    return rejected(null, 'invalid-state');
  }
  if (!isRecord(event) || typeof event.type !== 'string') {
    return rejected(state, 'invalid-event');
  }

  switch (event.type) {
    case 'stage-production':
      return applyStageProduction(state, event);
    case 'record-provisional-claims':
      return applyProvisionalClaims(state, event);
    case 'bind-server-job':
      return applyServerJob(state, event);
    case 'record-upload-attempt':
      return applyUploadAttempt(state, event);
    case 'record-upload-receipt':
      return applyUploadReceipt(state, event);
    case 'request-local-cleanup':
      return applyCleanupRequest(state, event);
    case 'discard':
      return applyDiscard(state, event);
    case 'request-retention-cleanup':
      return applyRetentionCleanup(state, event);
    case 'record-cleanup-complete':
      return applyCleanupCompletion(state, event);
    default:
      return rejected(state, 'invalid-event');
  }
}

export function validateVideoProductionHandoffState(
  value: unknown,
): value is VideoProductionHandoffState {
  if (
    !hasExactKeys(value, stateKeys) ||
    value.assetReadiness !== 'not-ready' ||
    value.m5Passed !== false ||
    value.postCreated !== false ||
    value.storageAction !== 'none' ||
    value.uploadPerformed !== false ||
    value.videoFeatureEnabled !== false ||
    !isTimestamp(value.createdAtMs) ||
    !isTimestamp(value.lastEventAtMs) ||
    value.lastEventAtMs < value.createdAtMs ||
    value.createdAtMs >
      Number.MAX_SAFE_INTEGER - VIDEO_LOCAL_STAGING_MAX_AGE_MS ||
    value.lastEventAtMs >
      value.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS ||
    !validateStaging(value.staging) ||
    !validateLocalPresence(value.localPresence) ||
    !validateReceiptsShape(value.receipts) ||
    !validateReplayReceipts(value.replayReceipts)
  ) {
    return false;
  }

  if (
    value.provisionalClaims !== null &&
    !validateClaims(value.provisionalClaims)
  ) {
    return false;
  }
  if (
    value.serverJob !== null &&
    (!validateServerJob(value.serverJob) ||
      !serverJobMatchesStaging(value.serverJob, value.staging))
  ) {
    return false;
  }
  if (
    !validateAttempts(
      value.uploadAttempts,
      value.staging,
      value.serverJob,
      value.receipts,
    )
  ) {
    return false;
  }

  const candidate = value as unknown as VideoProductionHandoffState;
  const shape = expectedStatusShape(candidate);
  if (shape === null) return false;
  if (
    shape.claims !== (candidate.provisionalClaims !== null) ||
    shape.serverJob !== (candidate.serverJob !== null) ||
    shape.attempts !== (candidate.uploadAttempts.length > 0) ||
    shape.clipReceipt !== (candidate.receipts.clip !== null) ||
    shape.thumbnailReceipt !== (candidate.receipts.thumbnail !== null)
  ) {
    return false;
  }

  if (shape.cleanup === 'none') {
    return (
      candidate.cleanup === null &&
      candidate.localPresence.clip === 'present' &&
      candidate.localPresence.thumbnail === 'present' &&
      candidate.localPresence.manifest === 'present'
    );
  }
  if (!validateCleanup(candidate.cleanup, candidate)) return false;
  if (shape.cleanup === 'pending') {
    return (
      candidate.cleanup.evidence === null &&
      candidate.localPresence.clip === 'present' &&
      candidate.localPresence.thumbnail === 'present' &&
      candidate.localPresence.manifest === 'present'
    );
  }
  return (
    candidate.cleanup.evidence !== null &&
    candidate.lastEventAtMs === candidate.cleanup.evidence.completedAtMs &&
    candidate.localPresence.clip === 'absent' &&
    candidate.localPresence.thumbnail === 'absent' &&
    candidate.localPresence.manifest === 'absent'
  );
}

function applyStageProduction(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, stageEventKeys) ||
    value.type !== 'stage-production' ||
    value.sourceKind !== 'production-preparation' ||
    !isIdempotencyKey(value.idempotencyKey) ||
    !isTimestamp(value.occurredAtMs) ||
    value.occurredAtMs >
      Number.MAX_SAFE_INTEGER - VIDEO_LOCAL_STAGING_MAX_AGE_MS ||
    !validateStaging(value.staging)
  ) {
    return rejected(state, 'invalid-event');
  }

  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  if (state !== null) return rejected(state, 'invalid-transition');

  return accepted(
    makeState({
      assetReadiness: 'not-ready',
      cleanup: null,
      createdAtMs: value.occurredAtMs,
      lastEventAtMs: value.occurredAtMs,
      localPresence: presentLocalSet(),
      m5Passed: false,
      postCreated: false,
      provisionalClaims: null,
      receipts: emptyReceipts(),
      replayReceipts: [
        makeReplayReceipt(value.idempotencyKey, checked.fingerprint),
      ],
      serverJob: null,
      staging: value.staging,
      status: 'staged',
      storageAction: 'none',
      uploadAttempts: [],
      uploadPerformed: false,
      videoFeatureEnabled: false,
    }),
  );
}

function applyProvisionalClaims(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, claimsEventKeys) ||
    value.type !== 'record-provisional-claims' ||
    !validateCommonEvent(value) ||
    !validateClaims(value.claims)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  const timing = validateTransitionTiming(state, value.occurredAtMs);
  if (timing) return timing;
  if (state === null || state.status !== 'staged') {
    return rejected(state, 'invalid-transition');
  }

  return accepted(
    makeState({
      ...state,
      lastEventAtMs: value.occurredAtMs,
      provisionalClaims: value.claims,
      replayReceipts: addReplayReceipt(
        state,
        value.idempotencyKey,
        checked.fingerprint,
      ),
      status: 'claims-complete',
    }),
  );
}

function applyServerJob(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, serverJobEventKeys) ||
    value.type !== 'bind-server-job' ||
    !validateCommonEvent(value) ||
    !validateServerJob(value.serverJob)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  const timing = validateTransitionTiming(state, value.occurredAtMs);
  if (timing) return timing;
  if (
    state === null ||
    state.status !== 'claims-complete' ||
    !serverJobMatchesStaging(value.serverJob, state.staging)
  ) {
    return rejected(state, 'invalid-transition');
  }

  return accepted(
    makeState({
      ...state,
      lastEventAtMs: value.occurredAtMs,
      replayReceipts: addReplayReceipt(
        state,
        value.idempotencyKey,
        checked.fingerprint,
      ),
      serverJob: value.serverJob,
      status: 'server-job-bound',
    }),
  );
}

function applyUploadAttempt(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, attemptEventKeys) ||
    value.type !== 'record-upload-attempt' ||
    !validateCommonEvent(value) ||
    !isOpaqueIdentity(value.attemptIdentity) ||
    value.actor !== 'user' ||
    value.automatic !== false ||
    value.execution !== 'foreground' ||
    !['initial-upload', 'retry-upload'].includes(
      typeof value.operation === 'string' ? value.operation : '',
    ) ||
    !isOpaqueIdentity(value.processingJobIdentity) ||
    !isIdempotencyKey(value.idempotencyScope)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  const timing = validateTransitionTiming(state, value.occurredAtMs);
  if (timing) return timing;
  if (
    state === null ||
    state.serverJob === null ||
    !['server-job-bound', 'handoff-in-progress'].includes(state.status) ||
    value.processingJobIdentity !== state.staging.processingJobIdentity ||
    value.idempotencyScope !== state.serverJob.idempotencyScope ||
    state.uploadAttempts.some(
      (attempt) => attempt.attemptIdentity === value.attemptIdentity,
    ) ||
    (value.operation === 'initial-upload' &&
      state.uploadAttempts.length !== 0) ||
    (value.operation === 'retry-upload' && state.uploadAttempts.length === 0)
  ) {
    return rejected(state, 'invalid-transition');
  }

  const attempt: VideoProductionUploadAttempt = {
    actor: 'user',
    attemptIdentity: value.attemptIdentity,
    automatic: false,
    clip: {
      objectKey: state.serverJob.clipObjectKey,
      state: state.receipts.clip === null ? 'pending' : 'receipt-confirmed',
    },
    execution: 'foreground',
    idempotencyScope: state.serverJob.idempotencyScope,
    operation: value.operation as VideoProductionUploadAttempt['operation'],
    processingJobIdentity: state.staging.processingJobIdentity,
    thumbnail: {
      objectKey: state.serverJob.thumbnailObjectKey,
      state:
        state.receipts.thumbnail === null ? 'pending' : 'receipt-confirmed',
    },
  };

  return accepted(
    makeState({
      ...state,
      lastEventAtMs: value.occurredAtMs,
      replayReceipts: addReplayReceipt(
        state,
        value.idempotencyKey,
        checked.fingerprint,
      ),
      status: 'handoff-in-progress',
      uploadAttempts: [...state.uploadAttempts, attempt],
    }),
  );
}

function applyUploadReceipt(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, uploadReceiptEventKeys) ||
    value.type !== 'record-upload-receipt' ||
    !validateCommonEvent(value) ||
    !['clip', 'thumbnail'].includes(
      typeof value.object === 'string' ? value.object : '',
    ) ||
    !validateReceiptEvidence(value.evidence)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  const timing = validateTransitionTiming(state, value.occurredAtMs);
  if (timing) return timing;
  if (
    state === null ||
    state.status !== 'handoff-in-progress' ||
    state.serverJob === null
  ) {
    return rejected(state, 'invalid-transition');
  }

  const object = value.object as 'clip' | 'thumbnail';
  const evidence = value.evidence as VideoProductionReceiptEvidence;
  const expectedObjectKey =
    object === 'clip'
      ? state.serverJob.clipObjectKey
      : state.serverJob.thumbnailObjectKey;
  if (
    state.receipts[object] !== null ||
    evidence.processingJobIdentity !==
      state.staging.processingJobIdentity ||
    evidence.objectKey !== expectedObjectKey ||
    !state.uploadAttempts.some(
      (attempt) =>
        attempt.attemptIdentity === evidence.attemptIdentity,
    )
  ) {
    return rejected(state, 'invalid-transition');
  }

  const receipts = {
    ...state.receipts,
    [object]: evidence,
  };
  const uploadAttempts = state.uploadAttempts.map((attempt) =>
    attempt.attemptIdentity === evidence.attemptIdentity
      ? {
          ...attempt,
          [object]: {
            ...attempt[object],
            state: 'receipt-confirmed' as const,
          },
        }
      : attempt,
  );
  const bothReceipts =
    receipts.clip !== null && receipts.thumbnail !== null;

  return accepted(
    makeState({
      ...state,
      lastEventAtMs: value.occurredAtMs,
      receipts,
      replayReceipts: addReplayReceipt(
        state,
        value.idempotencyKey,
        checked.fingerprint,
      ),
      status: bothReceipts
        ? 'receipts-confirmed'
        : 'handoff-in-progress',
      uploadAttempts,
    }),
  );
}

function applyCleanupRequest(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, cleanupRequestEventKeys) ||
    value.type !== 'request-local-cleanup' ||
    !validateCommonEvent(value) ||
    !isOpaqueIdentity(value.processingJobIdentity)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  const timing = validateTransitionTiming(state, value.occurredAtMs);
  if (timing) return timing;
  if (
    state === null ||
    state.status !== 'receipts-confirmed' ||
    value.processingJobIdentity !== state.staging.processingJobIdentity
  ) {
    return rejected(state, 'invalid-transition');
  }

  return accepted(
    makeCleanupPendingState(
      state,
      'both-receipts',
      value.occurredAtMs,
      state.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS,
      value.idempotencyKey,
      checked.fingerprint,
    ),
  );
}

function applyDiscard(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, discardEventKeys) ||
    value.type !== 'discard' ||
    !validateCommonEvent(value) ||
    !isOpaqueIdentity(value.processingJobIdentity) ||
    value.requestedBy !== 'user'
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  const timing = validateTransitionTiming(state, value.occurredAtMs);
  if (timing) return timing;
  if (
    state === null ||
    ['cleanup-pending', 'cleaned'].includes(state.status) ||
    value.processingJobIdentity !== state.staging.processingJobIdentity
  ) {
    return rejected(state, 'invalid-transition');
  }

  return accepted(
    makeCleanupPendingState(
      state,
      'user-discard',
      value.occurredAtMs,
      value.occurredAtMs,
      value.idempotencyKey,
      checked.fingerprint,
    ),
  );
}

function applyRetentionCleanup(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, cleanupRequestEventKeys) ||
    value.type !== 'request-retention-cleanup' ||
    !validateCommonEvent(value) ||
    !isOpaqueIdentity(value.processingJobIdentity)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  if (state === null) return rejected(state, 'invalid-transition');
  if (value.occurredAtMs < state.lastEventAtMs) {
    return rejected(state, 'timestamp-regression');
  }
  const deadline =
    state.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS;
  if (value.occurredAtMs > deadline) {
    return rejected(state, 'cleanup-deadline-exceeded');
  }
  if (
    value.occurredAtMs !== deadline ||
    ['cleanup-pending', 'cleaned'].includes(state.status) ||
    value.processingJobIdentity !== state.staging.processingJobIdentity
  ) {
    return rejected(state, 'invalid-transition');
  }

  return accepted(
    makeCleanupPendingState(
      state,
      'retention-deadline',
      value.occurredAtMs,
      deadline,
      value.idempotencyKey,
      checked.fingerprint,
    ),
  );
}

function applyCleanupCompletion(
  state: VideoProductionHandoffState | null,
  value: Record<string, unknown>,
): VideoProductionHandoffTransitionResult {
  if (
    !hasExactKeys(value, cleanupCompleteEventKeys) ||
    value.type !== 'record-cleanup-complete' ||
    !validateCommonEvent(value)
  ) {
    return rejected(state, 'invalid-event');
  }
  const checked = checkEvent(state, value);
  if (checked.result) return checked.result;
  if (
    state === null ||
    state.status !== 'cleanup-pending' ||
    state.cleanup === null
  ) {
    return rejected(state, 'invalid-transition');
  }
  if (value.occurredAtMs < state.lastEventAtMs) {
    return rejected(state, 'timestamp-regression');
  }
  if (value.occurredAtMs > state.cleanup.completeByMs) {
    return rejected(state, 'cleanup-deadline-exceeded');
  }
  if (
    !validateCleanupEvidence(value.evidence) ||
    value.evidence.completedAtMs !== value.occurredAtMs ||
    !cleanupEvidenceMatchesStaging(value.evidence, state.staging)
  ) {
    return rejected(state, 'invalid-cleanup-evidence');
  }

  return accepted(
    makeState({
      ...state,
      cleanup: {
        ...state.cleanup,
        evidence: value.evidence,
      },
      lastEventAtMs: value.occurredAtMs,
      localPresence: {
        clip: 'absent',
        manifest: 'absent',
        thumbnail: 'absent',
      },
      replayReceipts: addReplayReceipt(
        state,
        value.idempotencyKey,
        checked.fingerprint,
      ),
      status: 'cleaned',
    }),
  );
}

function makeCleanupPendingState(
  state: VideoProductionHandoffState,
  trigger: VideoProductionCleanupPlan['trigger'],
  requestedAtMs: number,
  completeByMs: number,
  idempotencyKey: string,
  fingerprint: string,
): VideoProductionHandoffState {
  return makeState({
    ...state,
    cleanup: {
      completeByMs,
      evidence: null,
      requestedAtMs,
      targets: {
        clipLocalIdentity: state.staging.clip.localIdentity,
        manifestLocalIdentity: state.staging.manifest.localIdentity,
        thumbnailLocalIdentity: state.staging.thumbnail.localIdentity,
      },
      trigger,
    },
    lastEventAtMs: requestedAtMs,
    replayReceipts: addReplayReceipt(
      state,
      idempotencyKey,
      fingerprint,
    ),
    status: 'cleanup-pending',
  });
}

function expectedStatusShape(value: VideoProductionHandoffState): {
  attempts: boolean;
  cleanup: 'complete' | 'none' | 'pending';
  claims: boolean;
  clipReceipt: boolean;
  serverJob: boolean;
  thumbnailReceipt: boolean;
} | null {
  switch (value.status) {
    case 'staged':
      return basicShape(false, false, false, false, 'none');
    case 'claims-complete':
      return basicShape(true, false, false, false, 'none');
    case 'server-job-bound':
      return basicShape(true, true, false, false, 'none');
    case 'handoff-in-progress':
      if (value.receipts.clip !== null && value.receipts.thumbnail !== null) {
        return null;
      }
      return basicShape(
        true,
        true,
        true,
        value.receipts.clip !== null,
        'none',
        value.receipts.thumbnail !== null,
      );
    case 'receipts-confirmed':
      return basicShape(true, true, true, true, 'none', true);
    case 'cleanup-pending':
    case 'cleaned':
      return cleanupStatusShape(value);
    default:
      return null;
  }
}

function basicShape(
  claims: boolean,
  serverJob: boolean,
  attempts: boolean,
  clipReceipt: boolean,
  cleanup: 'complete' | 'none' | 'pending',
  thumbnailReceipt = false,
) {
  return {
    attempts,
    cleanup,
    claims,
    clipReceipt,
    serverJob,
    thumbnailReceipt,
  };
}

function cleanupStatusShape(
  value: VideoProductionHandoffState,
): ReturnType<typeof basicShape> | null {
  if (value.cleanup === null) return null;
  const hasClaims = value.provisionalClaims !== null;
  const hasServerJob = value.serverJob !== null;
  const hasAttempts = value.uploadAttempts.length > 0;
  const clipReceipt = value.receipts.clip !== null;
  const thumbnailReceipt = value.receipts.thumbnail !== null;
  if (
    value.cleanup.trigger === 'both-receipts' &&
    (!clipReceipt || !thumbnailReceipt)
  ) {
    return null;
  }
  return basicShape(
    hasClaims,
    hasServerJob,
    hasAttempts,
    clipReceipt,
    value.status === 'cleaned' ? 'complete' : 'pending',
    thumbnailReceipt,
  );
}

function validateStaging(
  value: unknown,
): value is VideoProductionStagingIdentity {
  return (
    hasExactKeys(value, stagingKeys) &&
    isOpaqueIdentity(value.processingJobIdentity) &&
    isOpaqueIdentity(value.videoAssetAggregateIdentity) &&
    validateStagingObject(value.clip, 'primary-object') &&
    validateStagingObject(value.thumbnail, 'immutable-derivative') &&
    validateStagingObject(value.manifest, 'local-manifest') &&
    new Set([
      value.clip.localIdentity,
      value.thumbnail.localIdentity,
      value.manifest.localIdentity,
    ]).size === 3
  );
}

function validateStagingObject(
  value: unknown,
  role: 'immutable-derivative' | 'local-manifest' | 'primary-object',
): value is { localIdentity: string; role: typeof role } {
  return (
    hasExactKeys(value, stagingObjectKeys) &&
    isOpaqueLocalIdentity(value.localIdentity) &&
    value.role === role
  );
}

function validateClaims(
  value: unknown,
): value is NonNullable<
  VideoProductionHandoffState['provisionalClaims']
> {
  return (
    hasExactKeys(value, claimsKeys) &&
    validateClaim(value.clip) &&
    validateClaim(value.thumbnail)
  );
}

function validateClaim(value: unknown): value is VideoProductionObjectClaim {
  return (
    hasExactKeys(value, claimKeys) &&
    isPositiveSafeInteger(value.byteCount) &&
    isLowercaseSha256(value.sha256)
  );
}

function validateServerJob(
  value: unknown,
): value is VideoProductionServerJob {
  return (
    hasExactKeys(value, serverJobKeys) &&
    isOpaqueObjectKey(value.clipObjectKey) &&
    isOpaqueObjectKey(value.thumbnailObjectKey) &&
    value.clipObjectKey !== value.thumbnailObjectKey &&
    isIdempotencyKey(value.idempotencyScope) &&
    value.issuedBy === 'authenticated-server-orchestration' &&
    isOpaqueIdentity(value.processingJobIdentity)
  );
}

function serverJobMatchesStaging(
  serverJob: VideoProductionServerJob,
  staging: VideoProductionStagingIdentity,
): boolean {
  return serverJob.processingJobIdentity === staging.processingJobIdentity;
}

function validateAttempts(
  value: unknown,
  staging: VideoProductionStagingIdentity,
  serverJob: VideoProductionServerJob | null,
  receipts: VideoProductionHandoffState['receipts'],
): value is readonly VideoProductionUploadAttempt[] {
  if (!Array.isArray(value) || value.length > 32) return false;
  if (value.length > 0 && serverJob === null) return false;
  const identities = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const attempt = value[index];
    if (
      !validateAttempt(attempt) ||
      identities.has(attempt.attemptIdentity) ||
      attempt.processingJobIdentity !== staging.processingJobIdentity ||
      serverJob === null ||
      attempt.idempotencyScope !== serverJob.idempotencyScope ||
      attempt.clip.objectKey !== serverJob.clipObjectKey ||
      attempt.thumbnail.objectKey !== serverJob.thumbnailObjectKey ||
      (index === 0 && attempt.operation !== 'initial-upload') ||
      (index > 0 && attempt.operation !== 'retry-upload')
    ) {
      return false;
    }
    identities.add(attempt.attemptIdentity);
  }
  for (const object of ['clip', 'thumbnail'] as const) {
    const receipt = receipts[object];
    if (receipt !== null) {
      const attempt = value.find(
        (item) => item.attemptIdentity === receipt.attemptIdentity,
      );
      if (attempt === undefined || attempt[object].state !== 'receipt-confirmed') {
        return false;
      }
    }
  }
  return true;
}

function validateAttempt(
  value: unknown,
): value is VideoProductionUploadAttempt {
  return (
    hasExactKeys(value, attemptKeys) &&
    value.actor === 'user' &&
    isOpaqueIdentity(value.attemptIdentity) &&
    value.automatic === false &&
    validateAttemptObject(value.clip) &&
    value.execution === 'foreground' &&
    isIdempotencyKey(value.idempotencyScope) &&
    ['initial-upload', 'retry-upload'].includes(
      typeof value.operation === 'string' ? value.operation : '',
    ) &&
    isOpaqueIdentity(value.processingJobIdentity) &&
    validateAttemptObject(value.thumbnail)
  );
}

function validateAttemptObject(
  value: unknown,
): value is VideoProductionUploadAttempt['clip'] {
  return (
    hasExactKeys(value, attemptObjectKeys) &&
    isOpaqueObjectKey(value.objectKey) &&
    ['pending', 'receipt-confirmed'].includes(
      typeof value.state === 'string' ? value.state : '',
    )
  );
}

function validateReceiptsShape(
  value: unknown,
): value is VideoProductionHandoffState['receipts'] {
  return (
    hasExactKeys(value, receiptsKeys) &&
    (value.clip === null || validateReceiptEvidence(value.clip)) &&
    (value.thumbnail === null ||
      validateReceiptEvidence(value.thumbnail))
  );
}

function validateReceiptEvidence(
  value: unknown,
): value is VideoProductionReceiptEvidence {
  return (
    hasExactKeys(value, receiptEvidenceKeys) &&
    isOpaqueIdentity(value.attemptIdentity) &&
    value.confirmedBy === 'authenticated-server-orchestration' &&
    isOpaqueObjectKey(value.objectKey) &&
    isOpaqueIdentity(value.processingJobIdentity) &&
    isOpaqueIdentity(value.receiptIdentity)
  );
}

function validateCleanup(
  value: unknown,
  state: VideoProductionHandoffState,
): value is VideoProductionCleanupPlan {
  if (
    !hasExactKeys(value, cleanupKeys) ||
    !isTimestamp(value.requestedAtMs) ||
    !isTimestamp(value.completeByMs) ||
    value.requestedAtMs < state.createdAtMs ||
    value.requestedAtMs > value.completeByMs ||
    value.completeByMs >
      state.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS ||
    !['both-receipts', 'retention-deadline', 'user-discard'].includes(
      typeof value.trigger === 'string' ? value.trigger : '',
    ) ||
    !hasExactKeys(value.targets, cleanupTargetKeys) ||
    value.targets.clipLocalIdentity !== state.staging.clip.localIdentity ||
    value.targets.thumbnailLocalIdentity !==
      state.staging.thumbnail.localIdentity ||
    value.targets.manifestLocalIdentity !==
      state.staging.manifest.localIdentity
  ) {
    return false;
  }
  if (
    value.trigger === 'user-discard' &&
    value.completeByMs !== value.requestedAtMs
  ) {
    return false;
  }
  if (
    value.trigger === 'retention-deadline' &&
    (value.requestedAtMs !==
      state.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS ||
      value.completeByMs !== value.requestedAtMs)
  ) {
    return false;
  }
  if (
    value.trigger === 'both-receipts' &&
    value.completeByMs !==
      state.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS
  ) {
    return false;
  }
  return (
    value.evidence === null ||
    (validateCleanupEvidence(value.evidence) &&
      value.evidence.completedAtMs >= value.requestedAtMs &&
      value.evidence.completedAtMs <= value.completeByMs &&
      cleanupEvidenceMatchesStaging(value.evidence, state.staging))
  );
}

function validateCleanupEvidence(
  value: unknown,
): value is VideoProductionCleanupEvidence {
  return (
    hasExactKeys(value, cleanupEvidenceKeys) &&
    validateAbsenceEvidence(value.clip) &&
    isTimestamp(value.completedAtMs) &&
    validateAbsenceEvidence(value.manifest) &&
    validateAbsenceEvidence(value.thumbnail) &&
    new Set([
      value.clip.localIdentity,
      value.thumbnail.localIdentity,
      value.manifest.localIdentity,
    ]).size === 3
  );
}

function validateAbsenceEvidence(
  value: unknown,
): value is VideoProductionAbsenceEvidence {
  return (
    hasExactKeys(value, absenceEvidenceKeys) &&
    value.absent === true &&
    isOpaqueLocalIdentity(value.localIdentity) &&
    value.residueByteCount === 0 &&
    value.residueEntryCount === 0
  );
}

function cleanupEvidenceMatchesStaging(
  evidence: VideoProductionCleanupEvidence,
  staging: VideoProductionStagingIdentity,
): boolean {
  return (
    evidence.clip.localIdentity === staging.clip.localIdentity &&
    evidence.thumbnail.localIdentity === staging.thumbnail.localIdentity &&
    evidence.manifest.localIdentity === staging.manifest.localIdentity
  );
}

function validateLocalPresence(
  value: unknown,
): value is VideoProductionHandoffState['localPresence'] {
  return (
    hasExactKeys(value, localPresenceKeys) &&
    ['absent', 'present'].includes(
      typeof value.clip === 'string' ? value.clip : '',
    ) &&
    ['absent', 'present'].includes(
      typeof value.thumbnail === 'string' ? value.thumbnail : '',
    ) &&
    ['absent', 'present'].includes(
      typeof value.manifest === 'string' ? value.manifest : '',
    )
  );
}

function validateReplayReceipts(
  value: unknown,
): value is readonly IdempotencyReceipt[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 64) {
    return false;
  }
  const keys = new Set<string>();
  for (const receipt of value) {
    if (
      !hasExactKeys(receipt, replayReceiptKeys) ||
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

function validateCommonEvent(
  value: Record<string, unknown>,
): value is Record<string, unknown> & {
  idempotencyKey: string;
  occurredAtMs: number;
} {
  return (
    isIdempotencyKey(value.idempotencyKey) &&
    isTimestamp(value.occurredAtMs)
  );
}

function validateTransitionTiming(
  state: VideoProductionHandoffState | null,
  occurredAtMs: number,
): VideoProductionHandoffTransitionResult | null {
  if (state === null) return null;
  if (occurredAtMs < state.lastEventAtMs) {
    return rejected(state, 'timestamp-regression');
  }
  if (
    occurredAtMs >
    state.createdAtMs + VIDEO_LOCAL_STAGING_MAX_AGE_MS
  ) {
    return rejected(state, 'cleanup-deadline-exceeded');
  }
  return null;
}

function checkEvent(
  state: VideoProductionHandoffState | null,
  event: Record<string, unknown> & { idempotencyKey?: unknown },
): {
  fingerprint: string;
  result: VideoProductionHandoffTransitionResult | null;
} {
  const fingerprint = fingerprintEvent(event);
  if (
    fingerprint === null ||
    !isIdempotencyKey(event.idempotencyKey)
  ) {
    return {
      fingerprint: '',
      result: rejected(state, 'invalid-event'),
    };
  }
  if (state === null) return { fingerprint, result: null };
  const existing = state.replayReceipts.find(
    (receipt) => receipt.key === event.idempotencyKey,
  );
  if (!existing) return { fingerprint, result: null };
  return {
    fingerprint,
    result:
      existing.fingerprint === fingerprint
        ? accepted(state, true)
        : rejected(state, 'idempotency-key-conflict'),
  };
}

function makeState(
  value: VideoProductionHandoffState,
): VideoProductionHandoffState {
  return deepFreeze({
    ...value,
    cleanup:
      value.cleanup === null
        ? null
        : {
            ...value.cleanup,
            evidence:
              value.cleanup.evidence === null
                ? null
                : copyCleanupEvidence(value.cleanup.evidence),
            targets: { ...value.cleanup.targets },
          },
    localPresence: { ...value.localPresence },
    m5Passed: false,
    postCreated: false,
    provisionalClaims:
      value.provisionalClaims === null
        ? null
        : {
            clip: { ...value.provisionalClaims.clip },
            thumbnail: { ...value.provisionalClaims.thumbnail },
          },
    receipts: {
      clip:
        value.receipts.clip === null
          ? null
          : { ...value.receipts.clip },
      thumbnail:
        value.receipts.thumbnail === null
          ? null
          : { ...value.receipts.thumbnail },
    },
    replayReceipts: value.replayReceipts.map((receipt) => ({
      ...receipt,
    })),
    serverJob:
      value.serverJob === null ? null : { ...value.serverJob },
    staging: {
      clip: { ...value.staging.clip },
      manifest: { ...value.staging.manifest },
      processingJobIdentity: value.staging.processingJobIdentity,
      thumbnail: { ...value.staging.thumbnail },
      videoAssetAggregateIdentity:
        value.staging.videoAssetAggregateIdentity,
    },
    storageAction: 'none',
    uploadAttempts: value.uploadAttempts.map((attempt) => ({
      ...attempt,
      clip: { ...attempt.clip },
      thumbnail: { ...attempt.thumbnail },
    })),
    uploadPerformed: false,
    videoFeatureEnabled: false,
  });
}

function copyCleanupEvidence(
  value: VideoProductionCleanupEvidence,
): VideoProductionCleanupEvidence {
  return {
    clip: { ...value.clip },
    completedAtMs: value.completedAtMs,
    manifest: { ...value.manifest },
    thumbnail: { ...value.thumbnail },
  };
}

function presentLocalSet(): VideoProductionHandoffState['localPresence'] {
  return {
    clip: 'present',
    manifest: 'present',
    thumbnail: 'present',
  };
}

function emptyReceipts(): VideoProductionHandoffState['receipts'] {
  return { clip: null, thumbnail: null };
}

function accepted(
  state: VideoProductionHandoffState,
  replayed = false,
): VideoProductionHandoffTransitionResult {
  return Object.freeze({ accepted: true, replayed, state });
}

function rejected(
  state: VideoProductionHandoffState | null,
  reason: Extract<
    VideoProductionHandoffTransitionResult,
    { accepted: false }
  >['reason'],
): VideoProductionHandoffTransitionResult {
  return Object.freeze({
    accepted: false,
    postCreated: false,
    readyAssetCreated: false,
    reason,
    state,
    storageAction: 'none',
    uploadPerformed: false,
  });
}

function addReplayReceipt(
  state: VideoProductionHandoffState,
  key: string,
  fingerprint: string,
): readonly IdempotencyReceipt[] {
  return [...state.replayReceipts, makeReplayReceipt(key, fingerprint)];
}

function makeReplayReceipt(
  key: string,
  fingerprint: string,
): IdempotencyReceipt {
  return { fingerprint, key };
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
        ancestors.delete(value);
        return null;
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

function isOpaqueLocalIdentity(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^local_[a-z0-9]{16,64}$/.test(value)
  );
}

function isOpaqueIdentity(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[a-z][a-z0-9_-]{15,127}$/.test(value)
  );
}

function isOpaqueObjectKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^video-quarantine\/[a-f0-9]{64}$/.test(value)
  );
}

function isIdempotencyKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(value)
  );
}

function isLowercaseSha256(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function isTimestamp(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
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
