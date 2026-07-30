import type {
  VideoMeasurementCancellationEvidence,
  VideoMeasurementCleanupEvidence,
  VideoMeasurementClipEvidence,
  VideoMeasurementNativeResult,
  VideoMeasurementPhaseTimings,
  VideoMeasurementProcessFootprint,
  VideoMeasurementRequest,
  VideoMeasurementThumbnailEvidence,
} from '../../modules/video-measurement/src/VideoMeasurement.types.ts';

export type VideoMeasurementHarnessState = {
  activeJobId?: string;
  cleanup?: VideoMeasurementCleanupEvidence;
  errorCode?: string;
  lateResultSuppressed: boolean;
  result?: VideoMeasurementNativeResult;
  status:
    | 'idle'
    | 'processing'
    | 'cancelling'
    | 'succeeded'
    | 'cancelled'
    | 'failed'
    | 'cleaned'
    | 'unsupported';
};

export type VideoMeasurementHarnessAction =
  | { request: unknown; type: 'start' }
  | { type: 'cancel-requested' }
  | { jobId: string; result: unknown; type: 'native-result' }
  | { jobId: string; result: unknown; type: 'cleanup-result' };

export const initialVideoMeasurementHarnessState = Object.freeze({
  lateResultSuppressed: false,
  status: 'idle',
} satisfies VideoMeasurementHarnessState);

const requestKeys = [
  'durationMs',
  'fixtureRootUrl',
  'fixtureUrl',
  'jobId',
  'thumbnailTimeMs',
  'trimStartMs',
] as const;

const resultKeys = new Set([
  'cancellation',
  'cleanup',
  'clip',
  'device',
  'durationMs',
  'errorCode',
  'finishedAt',
  'jobId',
  'm5Passed',
  'measurementOnly',
  'phaseTimings',
  'processFootprint',
  'promotionEligible',
  'schemaVersion',
  'startedAt',
  'status',
  'supported',
  'thumbnail',
  'uploadAllowed',
]);

const clipAllowedMetadataKeys = new Set<string>();

const thumbnailAllowedMetadataKeys = new Set([
  'ColorModel',
  'Depth',
  'HasAlpha',
  'PixelHeight',
  'PixelWidth',
  'ProfileName',
  '{JFIF}',
  '{JFIF}.DensityUnit',
  '{JFIF}.IsProgressive',
  '{JFIF}.JFIFVersion',
  '{JFIF}.XDensity',
  '{JFIF}.YDensity',
]);

const privacyEvidenceKeys = [
  'locationMetadataKeys',
  'passed',
  'unclassifiedMetadataKeys',
  'userIdentifyingMetadataKeys',
] as const;

export function validateVideoMeasurementRequest(
  value: unknown,
): value is VideoMeasurementRequest {
  if (!hasExactKeys(value, requestKeys)) return false;
  return (
    isSafeJobId(value.jobId) &&
    isFiniteNonNegative(value.trimStartMs) &&
    isFiniteInRange(value.durationMs, 1_000, 5_000) &&
    isFiniteInRange(value.thumbnailTimeMs, 0, value.durationMs) &&
    value.thumbnailTimeMs < value.durationMs &&
    isPrivateFixturePair(value.fixtureUrl, value.fixtureRootUrl)
  );
}

export function validateVideoMeasurementResult(
  value: unknown,
  expectedJobId: string,
): value is VideoMeasurementNativeResult {
  if (!isResultRecord(value) || value.jobId !== expectedJobId) return false;
  if (Object.keys(value).some((key) => !resultKeys.has(key))) return false;
  if (
    value.schemaVersion !== 1 ||
    value.measurementOnly !== true ||
    value.uploadAllowed !== false ||
    value.promotionEligible !== false ||
    value.m5Passed !== false ||
    !hasOrderedTimestamps(value.startedAt, value.finishedAt) ||
    !isFiniteNonNegative(value.durationMs) ||
    !validateCleanup(value.cleanup)
  ) {
    return false;
  }

  switch (value.status) {
    case 'succeeded':
      return (
        value.supported === true &&
        value.errorCode === undefined &&
        validateClip(value.clip) &&
        validateThumbnail(value.thumbnail) &&
        validatePhaseTimings(value.phaseTimings) &&
        validateProcessFootprint(value.processFootprint) &&
        validateDevice(value.device) &&
        value.cancellation === undefined
      );
    case 'cancelled':
      return (
        value.supported === true &&
        value.clip === undefined &&
        value.thumbnail === undefined &&
        validateCancellation(value.cancellation) &&
        validatePhaseTimings(value.phaseTimings) &&
        value.cleanup.allAbsent
      );
    case 'cleaned':
      return (
        value.clip === undefined &&
        value.thumbnail === undefined &&
        value.cleanup.allAbsent
      );
    case 'failed':
      return (
        value.supported === true &&
        typeof value.errorCode === 'string' &&
        value.errorCode.length > 0 &&
        (value.clip === undefined || validateMeasuredClip(value.clip)) &&
        (value.thumbnail === undefined ||
          validateMeasuredThumbnail(value.thumbnail)) &&
        value.cleanup.allAbsent
      );
    case 'unsupported':
      return (
        value.supported === false &&
        typeof value.errorCode === 'string' &&
        value.clip === undefined &&
        value.thumbnail === undefined &&
        value.cleanup.allAbsent
      );
    case 'cancelling':
      return false;
  }
}

export function reduceVideoMeasurementHarness(
  state: VideoMeasurementHarnessState,
  action: VideoMeasurementHarnessAction,
): VideoMeasurementHarnessState {
  switch (action.type) {
    case 'start':
      if (
        state.status === 'processing' ||
        state.status === 'cancelling' ||
        !validateVideoMeasurementRequest(action.request)
      ) {
        return state;
      }
      return {
        activeJobId: action.request.jobId,
        lateResultSuppressed: false,
        status: 'processing',
      };
    case 'cancel-requested':
      return state.status === 'processing' && state.activeJobId
        ? { ...state, status: 'cancelling' }
        : state;
    case 'native-result':
      return reduceNativeResult(state, action.jobId, action.result);
    case 'cleanup-result':
      if (
        action.jobId !== state.activeJobId &&
        action.jobId !== state.result?.jobId
      ) {
        return state;
      }
      if (
        !validateVideoMeasurementResult(action.result, action.jobId) ||
        action.result.status !== 'cleaned'
      ) {
        return {
          ...state,
          activeJobId: undefined,
          errorCode: 'invalid-cleanup-evidence',
          result: undefined,
          status: 'failed',
        };
      }
      return {
        activeJobId: undefined,
        cleanup: action.result.cleanup,
        lateResultSuppressed: state.lateResultSuppressed,
        result: action.result,
        status: 'cleaned',
      };
  }
}

function reduceNativeResult(
  state: VideoMeasurementHarnessState,
  jobId: string,
  result: unknown,
): VideoMeasurementHarnessState {
  if (state.activeJobId !== jobId) return state;

  if (state.status === 'cancelling') {
    if (
      validateVideoMeasurementResult(result, jobId) &&
      result.status === 'cancelled'
    ) {
      return {
        activeJobId: undefined,
        cleanup: result.cleanup,
        errorCode: result.errorCode ?? 'cancelled',
        lateResultSuppressed: result.cancellation?.lateResultSuppressed === true,
        result,
        status: 'cancelled',
      };
    }
    if (hasZeroResidueFromMatchingJob(result, jobId)) {
      return {
        activeJobId: undefined,
        cleanup: result.cleanup,
        errorCode: 'late-native-result-suppressed',
        lateResultSuppressed: true,
        status: 'cancelled',
      };
    }
    return state;
  }

  if (state.status !== 'processing') return state;
  if (!validateVideoMeasurementResult(result, jobId)) {
    return {
      activeJobId: undefined,
      errorCode: 'invalid-native-evidence',
      lateResultSuppressed: false,
      status: 'failed',
    };
  }

  return {
    activeJobId: undefined,
    cleanup: result.cleanup,
    errorCode: result.errorCode,
    lateResultSuppressed: false,
    result,
    status: result.status,
  };
}

function validateClip(value: unknown): value is VideoMeasurementClipEvidence {
  if (!validateMeasuredClip(value)) return false;
  const width = value.displayWidth;
  const height = value.displayHeight;
  const audioPresent = value.audioPresent;
  return (
    value.profileConforms === true &&
    value.container === 'mp4' &&
    value.videoCodec === 'avc1' &&
    audioPresent === value.sourceAudioPresent &&
    (audioPresent ? value.audioCodec === 'mp4a' : value.audioCodec === undefined) &&
    isFiniteInRange(value.durationMs, 1_000, 5_000) &&
    Math.max(width, height) <= 960 &&
    Math.min(width, height) <= 540 &&
    value.aspectRatioPreserved === true &&
    value.neverUpscaled === true &&
    validateSignature(value.signature) &&
    validateOrientation(value.orientation) &&
    validateColor(value.color) &&
    validatePrivacy(
      value.privacy,
      value.metadataKeys,
      clipAllowedMetadataKeys,
    )
  );
}

function validateMeasuredClip(
  value: unknown,
): value is VideoMeasurementClipEvidence {
  if (!isRecord(value)) return false;
  const width = value.displayWidth;
  const height = value.displayHeight;
  const encodedWidth = value.encodedWidth;
  const encodedHeight = value.encodedHeight;
  const audioPresent = value.audioPresent;
  const sourceAudioPresent = value.sourceAudioPresent;
  return (
    typeof value.profileConforms === 'boolean' &&
    value.container === 'mp4' &&
    typeof value.videoCodec === 'string' &&
    value.videoCodec.length === 4 &&
    typeof value.aspectRatioPreserved === 'boolean' &&
    typeof audioPresent === 'boolean' &&
    typeof sourceAudioPresent === 'boolean' &&
    (value.audioCodec === undefined ||
      (typeof value.audioCodec === 'string' && value.audioCodec.length === 4)) &&
    isFinitePositive(value.durationMs) &&
    isPositiveInteger(value.bytes) &&
    isPositiveInteger(width) &&
    isPositiveInteger(height) &&
    isPositiveInteger(encodedWidth) &&
    isPositiveInteger(encodedHeight) &&
    typeof value.neverUpscaled === 'boolean' &&
    isFinitePositive(value.frameRate) &&
    validateMeasuredSignature(value.signature) &&
    validateMeasuredOrientation(value.orientation) &&
    validateMeasuredColor(value.color) &&
    validateMetadataKeys(value.metadataKeys) &&
    validateMeasuredPrivacy(
      value.privacy,
      value.metadataKeys,
      clipAllowedMetadataKeys,
    )
  );
}

function validateThumbnail(
  value: unknown,
): value is VideoMeasurementThumbnailEvidence {
  if (!validateMeasuredThumbnail(value)) return false;
  return (
    value.profileConforms === true &&
    value.signatureMatches === true &&
    Math.max(value.width, value.height) <= 512 &&
    value.orientationApplied === true &&
    value.embeddedMetadataKeys.length === 0 &&
    validatePrivacy(
      value.privacy,
      value.metadataKeys,
      thumbnailAllowedMetadataKeys,
    )
  );
}

function validateMeasuredThumbnail(
  value: unknown,
): value is VideoMeasurementThumbnailEvidence {
  if (!isRecord(value)) return false;
  const metadataKeys = value.metadataKeys;
  const embeddedMetadataKeys = value.embeddedMetadataKeys;
  return (
    typeof value.profileConforms === 'boolean' &&
    value.format === 'jpeg' &&
    typeof value.signatureMatches === 'boolean' &&
    isPositiveInteger(value.width) &&
    isPositiveInteger(value.height) &&
    isPositiveInteger(value.bytes) &&
    typeof value.orientationApplied === 'boolean' &&
    validateMetadataKeys(metadataKeys) &&
    Array.isArray(embeddedMetadataKeys) &&
    embeddedMetadataKeys.every(
      (key) =>
        typeof key === 'string' &&
        metadataKeys.includes(key) &&
        !thumbnailAllowedMetadataKeys.has(key),
    ) &&
    validateMeasuredPrivacy(
      value.privacy,
      metadataKeys,
      thumbnailAllowedMetadataKeys,
    )
  );
}

function validateSignature(value: unknown) {
  return (
    validateMeasuredSignature(value) &&
    value.matchesMp4 === true
  );
}

function validateMeasuredSignature(value: unknown): value is {
  compatibleBrands: string[];
  majorBrand: string;
  matchesMp4: boolean;
  type: 'iso-bmff-ftyp';
} {
  return (
    isRecord(value) &&
    value.type === 'iso-bmff-ftyp' &&
    typeof value.matchesMp4 === 'boolean' &&
    typeof value.majorBrand === 'string' &&
    value.majorBrand.length === 4 &&
    Array.isArray(value.compatibleBrands) &&
    value.compatibleBrands.every(
      (brand) => typeof brand === 'string' && brand.length === 4,
    )
  );
}

function validateOrientation(value: unknown) {
  return (
    isRecord(value) &&
    value.applied === true &&
    value.displayMatchesEncoded === true &&
    value.outputTransformIdentity === true
  );
}

function validateMeasuredOrientation(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.applied === 'boolean' &&
    typeof value.displayMatchesEncoded === 'boolean' &&
    typeof value.outputTransformIdentity === 'boolean'
  );
}

function validateColor(value: unknown) {
  if (!validateMeasuredColor(value)) return false;
  return (
    value.sdr === true &&
    value.primariesTag.toLowerCase().includes('709') &&
    value.transferTag.toLowerCase().includes('709') &&
    value.matrixTag.toLowerCase().includes('709') &&
    ((value.bitDepthEvidence === 'unavailable' && value.bitDepth === undefined) ||
      (value.bitDepthEvidence === 'measured' &&
        isPositiveInteger(value.bitDepth) &&
        value.bitDepth <= 8))
  );
}

function validateMeasuredColor(
  value: unknown,
): value is VideoMeasurementClipEvidence['color'] {
  if (!isRecord(value)) return false;
  return (
    typeof value.sdr === 'boolean' &&
    typeof value.primariesTag === 'string' &&
    typeof value.transferTag === 'string' &&
    typeof value.matrixTag === 'string' &&
    ((value.bitDepthEvidence === 'unavailable' && value.bitDepth === undefined) ||
      (value.bitDepthEvidence === 'measured' &&
        isPositiveInteger(value.bitDepth)))
  );
}

function validatePrivacy(
  value: unknown,
  metadataKeys: string[],
  allowedMetadataKeys: ReadonlySet<string>,
) {
  return (
    validateMeasuredPrivacy(value, metadataKeys, allowedMetadataKeys) &&
    value.passed === true &&
    value.locationMetadataKeys.length === 0 &&
    value.unclassifiedMetadataKeys.length === 0 &&
    value.userIdentifyingMetadataKeys.length === 0
  );
}

function validateMeasuredPrivacy(
  value: unknown,
  metadataKeys: string[],
  allowedMetadataKeys: ReadonlySet<string>,
): value is {
  locationMetadataKeys: string[];
  passed: boolean;
  unclassifiedMetadataKeys: string[];
  userIdentifyingMetadataKeys: string[];
} {
  if (!hasExactKeys(value, privacyEvidenceKeys)) return false;
  const expected = classifyMetadataKeys(metadataKeys, allowedMetadataKeys);
  const expectedPassed =
    expected.locationMetadataKeys.length === 0 &&
    expected.unclassifiedMetadataKeys.length === 0 &&
    expected.userIdentifyingMetadataKeys.length === 0;
  return (
    typeof value.passed === 'boolean' &&
    value.passed === expectedPassed &&
    sameStrings(value.locationMetadataKeys, expected.locationMetadataKeys) &&
    sameStrings(
      value.unclassifiedMetadataKeys,
      expected.unclassifiedMetadataKeys,
    ) &&
    sameStrings(
      value.userIdentifyingMetadataKeys,
      expected.userIdentifyingMetadataKeys,
    )
  );
}

function classifyMetadataKeys(
  metadataKeys: string[],
  allowedMetadataKeys: ReadonlySet<string>,
) {
  const locationTerms = [
    'location',
    'gps',
    'latitude',
    'longitude',
    'iso6709',
  ];
  const userTerms = [
    'artist',
    'author',
    'comment',
    'copyright',
    'creator',
    'device',
    'description',
    'make',
    'model',
    'owner',
    'software',
    'title',
    'user',
  ];
  const locationMetadataKeys: string[] = [];
  const unclassifiedMetadataKeys: string[] = [];
  const userIdentifyingMetadataKeys: string[] = [];
  for (const key of metadataKeys) {
    const normalized = key.toLowerCase();
    const isLocation = locationTerms.some((term) => normalized.includes(term));
    const isUserIdentifying = userTerms.some((term) =>
      normalized.includes(term),
    );
    if (isLocation) locationMetadataKeys.push(key);
    if (isUserIdentifying) userIdentifyingMetadataKeys.push(key);
    if (
      !isLocation &&
      !isUserIdentifying &&
      !allowedMetadataKeys.has(key)
    ) {
      unclassifiedMetadataKeys.push(key);
    }
  }
  return {
    locationMetadataKeys,
    unclassifiedMetadataKeys,
    userIdentifyingMetadataKeys,
  };
}

function sameStrings(value: unknown, expected: string[]) {
  return (
    Array.isArray(value) &&
    value.length === expected.length &&
    value.every((key, index) => key === expected[index])
  );
}

function validateDevice(value: unknown) {
  return (
    isRecord(value) &&
    value.batteryMetadataOnly === true &&
    ['unknown', 'unplugged', 'charging', 'full'].includes(
      typeof value.batteryState === 'string' ? value.batteryState : '',
    ) &&
    typeof value.hardwareModelIdentifier === 'string' &&
    value.hardwareModelIdentifier.length > 0 &&
    typeof value.iosSystemVersion === 'string' &&
    value.iosSystemVersion.length > 0 &&
    ['nominal', 'fair', 'serious', 'critical', 'unknown'].includes(
      typeof value.thermalState === 'string' ? value.thermalState : '',
    ) &&
    (value.batteryLevelFraction === undefined ||
      (typeof value.batteryLevelFraction === 'number' &&
        Number.isFinite(value.batteryLevelFraction) &&
        value.batteryLevelFraction >= 0 &&
        value.batteryLevelFraction <= 1))
  );
}

function validateMetadataKeys(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (key) =>
        typeof key === 'string' && key.length > 0 && key.length <= 160,
    ) &&
    value.every((key, index) => index === 0 || value[index - 1] < key)
  );
}

function validateCleanup(
  value: unknown,
): value is VideoMeasurementCleanupEvidence {
  if (!isRecord(value) || !isTimestamp(value.capturedAt)) return false;
  const actualAllAbsent =
    value.clipExists === false &&
    value.thumbnailExists === false &&
    value.partialFileExists === false &&
    value.jobDirectoryExists === false &&
    value.residueCount === 0 &&
    value.residueBytes === 0;
  return (
    typeof value.clipExists === 'boolean' &&
    typeof value.thumbnailExists === 'boolean' &&
    typeof value.partialFileExists === 'boolean' &&
    typeof value.jobDirectoryExists === 'boolean' &&
    isNonNegativeInteger(value.residueCount) &&
    isNonNegativeInteger(value.residueBytes) &&
    value.allAbsent === actualAllAbsent
  );
}

function validateCancellation(
  value: unknown,
): value is VideoMeasurementCancellationEvidence {
  return (
    isRecord(value) &&
    value.terminal === true &&
    value.idempotent === true &&
    value.lateResultSuppressed === true &&
    isTimestamp(value.requestedAt) &&
    isTimestamp(value.finishedAt) &&
    Date.parse(value.finishedAt) >= Date.parse(value.requestedAt) &&
    isFiniteNonNegative(value.latencyMs)
  );
}

function validatePhaseTimings(
  value: unknown,
): value is VideoMeasurementPhaseTimings {
  if (!isRecord(value)) return false;
  return [
    value.cleanupMs,
    value.clipInspectionMs,
    value.exportMs,
    value.prepareMs,
    value.thumbnailInspectionMs,
    value.thumbnailMs,
    value.totalMs,
  ].every(isFiniteNonNegative);
}

function validateProcessFootprint(
  value: unknown,
): value is VideoMeasurementProcessFootprint {
  if (!isRecord(value)) return false;
  return (
    isPositiveInteger(value.beforeBytes) &&
    isPositiveInteger(value.afterBytes) &&
    isPositiveInteger(value.maxSampledBytes) &&
    value.maxSampledBytes >= value.beforeBytes &&
    value.maxSampledBytes >= value.afterBytes &&
    isPositiveInteger(value.sampleCount) &&
    value.sampleCount >= 2 &&
    isPositiveInteger(value.samplingIntervalMs)
  );
}

function isPrivateFixturePair(
  fixtureUrlValue: unknown,
  rootUrlValue: unknown,
) {
  if (
    typeof fixtureUrlValue !== 'string' ||
    typeof rootUrlValue !== 'string'
  ) {
    return false;
  }
  try {
    const fixtureUrl = new URL(fixtureUrlValue);
    const rootUrl = new URL(rootUrlValue);
    if (
      fixtureUrl.protocol !== 'file:' ||
      rootUrl.protocol !== 'file:' ||
      fixtureUrl.hostname !== '' ||
      rootUrl.hostname !== '' ||
      fixtureUrl.search ||
      fixtureUrl.hash ||
      rootUrl.search ||
      rootUrl.hash
    ) {
      return false;
    }
    const fixturePath = decodeURIComponent(fixtureUrl.pathname);
    const rootPath = decodeURIComponent(rootUrl.pathname).replace(/\/+$/, '');
    return (
      rootPath.length > 1 &&
      fixturePath !== rootPath &&
      fixturePath.startsWith(`${rootPath}/`) &&
      !fixturePath.includes('\\') &&
      !rootPath.includes('\\')
    );
  } catch {
    return false;
  }
}

function hasZeroResidueFromMatchingJob(
  value: unknown,
  expectedJobId: string,
): value is {
  cleanup: VideoMeasurementCleanupEvidence;
  jobId: string;
} {
  return (
    isRecord(value) &&
    value.jobId === expectedJobId &&
    validateCleanup(value.cleanup) &&
    value.cleanup.allAbsent
  );
}

function isResultRecord(
  value: unknown,
): value is VideoMeasurementNativeResult & Record<string, unknown> {
  return (
    isRecord(value) &&
    typeof value.jobId === 'string' &&
    typeof value.status === 'string' &&
    typeof value.supported === 'boolean' &&
    typeof value.startedAt === 'string' &&
    typeof value.finishedAt === 'string' &&
    typeof value.durationMs === 'number' &&
    isRecord(value.cleanup)
  );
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

function hasOrderedTimestamps(startedAt: unknown, finishedAt: unknown) {
  return (
    isTimestamp(startedAt) &&
    isTimestamp(finishedAt) &&
    Date.parse(finishedAt) >= Date.parse(startedAt)
  );
}

function isSafeJobId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^video-measurement-[a-z0-9-]{1,48}$/.test(value)
  );
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFiniteInRange(
  value: unknown,
  minimum: number,
  maximum: number,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  );
}
