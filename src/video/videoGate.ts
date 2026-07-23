export const videoFeatureGate = Object.freeze({
  enabled: false,
  entry: 'denied',
  reason: 'm5-not-passed',
} as const);

export type VideoCandidateProvenance =
  | 'original-source'
  | 'device-processed';

export type LocalVideoFileEvidence = {
  exists: true;
  isFile: true;
  localUri: string;
};

export type LocalVideoCandidate = {
  durationMs: number;
  localFile: LocalVideoFileEvidence;
  provenance: VideoCandidateProvenance;
};

export type VideoQuarantineAttempt = {
  candidate: LocalVideoCandidate;
  idempotencyKey: string;
};

export type VideoInspectionPolicyResult = {
  actualDurationMs: number;
  bytesWithinApprovedPolicy: boolean;
  codecAllowedByApprovedPolicy: boolean;
  mimeSignatureMatches: boolean;
};

export type VideoInspectionOutcome =
  | typeof cleanupRequiredNoPostOutcome
  | typeof promotionEligibleOutcome;

export const cleanupRequiredNoPostOutcome = Object.freeze({
  outcome: 'cleanup-required',
  postAllowed: false,
} as const);

export const promotionEligibleOutcome = Object.freeze({
  outcome: 'promotion-eligible',
} as const);

const candidateKeys = ['durationMs', 'localFile', 'provenance'] as const;
const localFileKeys = ['exists', 'isFile', 'localUri'] as const;
const quarantineAttemptKeys = ['candidate', 'idempotencyKey'] as const;
const inspectionPolicyResultKeys = [
  'actualDurationMs',
  'bytesWithinApprovedPolicy',
  'codecAllowedByApprovedPolicy',
  'mimeSignatureMatches',
] as const;

export function canEnterVideoFeature(): false {
  return false;
}

export function validateLocalVideoCandidate(
  value: unknown,
): value is LocalVideoCandidate {
  if (!hasExactKeys(value, candidateKeys)) return false;
  return (
    value.provenance === 'device-processed' &&
    isEligibleDuration(value.durationMs) &&
    validateLocalVideoFileEvidence(value.localFile)
  );
}

export function validateVideoQuarantineAttempt(
  value: unknown,
): value is VideoQuarantineAttempt {
  if (!hasExactKeys(value, quarantineAttemptKeys)) return false;
  return (
    validateLocalVideoCandidate(value.candidate) &&
    typeof value.idempotencyKey === 'string' &&
    value.idempotencyKey.trim().length > 0
  );
}

export function validateVideoInspectionPolicyResult(
  value: unknown,
): value is VideoInspectionPolicyResult {
  if (!hasExactKeys(value, inspectionPolicyResultKeys)) return false;
  return (
    isEligibleDuration(value.actualDurationMs) &&
    value.mimeSignatureMatches === true &&
    value.bytesWithinApprovedPolicy === true &&
    value.codecAllowedByApprovedPolicy === true
  );
}

export function assessVideoInspection(
  attempt: unknown,
  inspection: unknown,
): VideoInspectionOutcome {
  if (
    !validateVideoQuarantineAttempt(attempt) ||
    !validateVideoInspectionPolicyResult(inspection)
  ) {
    return cleanupRequiredNoPostOutcome;
  }
  return promotionEligibleOutcome;
}

function validateLocalVideoFileEvidence(
  value: unknown,
): value is LocalVideoFileEvidence {
  if (!hasExactKeys(value, localFileKeys)) return false;
  return (
    value.exists === true &&
    value.isFile === true &&
    typeof value.localUri === 'string' &&
    /^file:\/\/\/\S+$/.test(value.localUri)
  );
}

function isEligibleDuration(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 1000 &&
    value <= 5000
  );
}

function hasExactKeys<const Keys extends readonly string[]>(
  value: unknown,
  expectedKeys: Keys,
): value is Record<Keys[number], unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const actualKeys = Object.keys(value).sort();
  const sortedExpectedKeys = [...expectedKeys].sort();
  return (
    actualKeys.length === sortedExpectedKeys.length &&
    actualKeys.every((key, index) => key === sortedExpectedKeys[index])
  );
}
