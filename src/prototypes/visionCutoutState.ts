import {
  visionCutoutFixtureIds,
  type VisionCutoutCapability,
  type VisionCutoutFixtureId,
  type VisionCutoutNativeResult,
} from '../../modules/vision-cutout/src/VisionCutout.types.ts';

export type VisionCutoutPrototypeStatus =
  | 'idle'
  | 'checking'
  | 'processing'
  | 'succeeded'
  | 'no-subject'
  | 'unsupported'
  | 'cancelling'
  | 'cancelled'
  | 'failed'
  | 'cleaned';

export type VisionCutoutPrototypeState = {
  activeJobId?: string;
  capability?: VisionCutoutCapability;
  errorCode?: string;
  result?: VisionCutoutNativeResult;
  selectedFixtureId: VisionCutoutFixtureId;
  status: VisionCutoutPrototypeStatus;
};

export type VisionCutoutPrototypeAction =
  | { type: 'check-capability' }
  | { capability: VisionCutoutCapability; type: 'capability-result' }
  | { fixtureId: VisionCutoutFixtureId; type: 'select-fixture' }
  | { jobId: string; type: 'start' }
  | { type: 'cancel-requested' }
  | { jobId: string; result: unknown; type: 'native-result' }
  | { cleanupOutputAbsent: true; jobId: string; type: 'cleanup-completed' }
  | {
      cleanupOutputAbsent?: boolean;
      errorCode: string;
      jobId?: string;
      type: 'operation-failed';
    };

export const initialVisionCutoutPrototypeState = Object.freeze({
  selectedFixtureId: visionCutoutFixtureIds[0],
  status: 'idle',
} satisfies VisionCutoutPrototypeState);

export function reduceVisionCutoutPrototype(
  state: VisionCutoutPrototypeState,
  action: VisionCutoutPrototypeAction,
): VisionCutoutPrototypeState {
  switch (action.type) {
    case 'check-capability':
      return isBusy(state) || state.status === 'succeeded'
        ? state
        : { ...state, errorCode: undefined, status: 'checking' };
    case 'capability-result':
      if (state.status !== 'checking') return state;
      if (!validateVisionCutoutCapability(action.capability)) {
        return { ...state, errorCode: 'invalid-capability-metadata', status: 'failed' };
      }
      return action.capability.supported
        ? { ...state, capability: action.capability, errorCode: undefined, status: 'idle' }
        : {
            ...state,
            capability: action.capability,
            errorCode: action.capability.unsupportedReason ?? 'unsupported',
            status: 'unsupported',
          };
    case 'select-fixture':
      return isBusy(state) ? state : { ...state, selectedFixtureId: action.fixtureId };
    case 'start':
      if (!canStartVisionCutout(state) || !isSafePrototypeJobId(action.jobId)) return state;
      return {
        ...state,
        activeJobId: action.jobId,
        errorCode: undefined,
        result: undefined,
        status: 'processing',
      };
    case 'cancel-requested':
      return state.status === 'processing' && state.activeJobId
        ? { ...state, status: 'cancelling' }
        : state;
    case 'native-result':
      return reduceNativeResult(state, action.jobId, action.result);
    case 'cleanup-completed':
      if (state.activeJobId !== action.jobId && state.result?.jobId !== action.jobId) return state;
      return {
        ...state,
        activeJobId: undefined,
        errorCode: undefined,
        result: state.result
          ? {
              ...state.result,
              cleanupOutputAbsent: action.cleanupOutputAbsent,
              outputLocalUri: undefined,
            }
          : undefined,
        status: 'cleaned',
      };
    case 'operation-failed':
      if (action.jobId && action.jobId !== state.activeJobId && action.jobId !== state.result?.jobId) {
        return state;
      }
      return {
        ...state,
        activeJobId: undefined,
        errorCode: action.errorCode,
        result: action.errorCode === 'cleanup-failed' && state.result
          ? { ...state.result, cleanupOutputAbsent: action.cleanupOutputAbsent }
          : undefined,
        status: 'failed',
      };
  }
}

export function canStartVisionCutout(state: VisionCutoutPrototypeState) {
  return Boolean(state.capability?.supported) && !state.result?.outputLocalUri &&
    ['idle', 'no-subject', 'cancelled', 'failed', 'cleaned'].includes(state.status);
}

export function createVisionCutoutUnmountPlan(state: VisionCutoutPrototypeState) {
  const jobId = state.activeJobId ?? state.result?.jobId;
  return {
    cancelJobId: state.status === 'processing' || state.status === 'cancelling'
      ? state.activeJobId
      : undefined,
    cleanupJobId: jobId,
  };
}

export function isSafePrototypeJobId(value: unknown): value is string {
  return typeof value === 'string' && /^prototype-cutout-[a-z0-9-]{1,64}$/.test(value);
}

export function validateVisionCutoutSucceededResult(
  value: unknown,
  expectedJobId: string,
  expectedFixtureId: VisionCutoutFixtureId,
): value is VisionCutoutNativeResult {
  if (!isResultRecord(value) || value.status !== 'succeeded' || value.supported !== true) return false;
  return value.jobId === expectedJobId && value.fixtureId === expectedFixtureId &&
    areOrderedTimestamps(value.startedAt, value.finishedAt) &&
    isFiniteNonNegative(value.durationMs) &&
    isPositiveInteger(value.inputWidth) && isPositiveInteger(value.inputHeight) &&
    isPositiveInteger(value.outputWidth) && isPositiveInteger(value.outputHeight) &&
    isPositiveInteger(value.outputBytes) && value.mime === 'image/png' &&
    validateTrueAlpha(value) && validateProcessFootprint(value) &&
    validatePhaseDurations(value.phaseDurations) &&
    value.fixtureSource === 'synthetic' && value.realFixtureAvailability === 'not-provided' &&
    typeof value.fixtureColorSpace === 'string' && value.fixtureColorSpace.length > 0 &&
    ['standard', 'extended'].includes(value.fixtureDynamicRange ?? '') &&
    ['up', 'right'].includes(value.fixtureOrientation ?? '') &&
    value.jobOutputExists === true &&
    isNonNegativeInteger(value.prototypeTempEntryCount) &&
    isNonNegativeInteger(value.prototypeTempBytes) &&
    isNonNegativeInteger(value.prototypeTempResidueCount) &&
    typeof value.outputLocalUri === 'string' && isPrototypeFileUri(value.outputLocalUri);
}

export function validateVisionCutoutCancelledResult(
  value: unknown,
  expectedJobId: string,
  expectedFixtureId: VisionCutoutFixtureId,
): value is VisionCutoutNativeResult {
  if (!isResultRecord(value) || value.status !== 'cancelled' || value.supported !== true) {
    return false;
  }
  return value.jobId === expectedJobId && value.fixtureId === expectedFixtureId &&
    areOrderedTimestamps(value.startedAt, value.finishedAt) &&
    typeof value.cancellationRequestedAt === 'string' &&
    typeof value.cancellationFinishedAt === 'string' &&
    areOrderedTimestamps(value.cancellationRequestedAt, value.cancellationFinishedAt) &&
    value.cancellationFinishedAt === value.finishedAt &&
    isFiniteNonNegative(value.cancellationLatencyMs ?? Number.NaN) &&
    typeof value.cleanupOutputAbsent === 'boolean' &&
    typeof value.jobOutputExists === 'boolean' &&
    value.cleanupOutputAbsent === !value.jobOutputExists &&
    isNonNegativeInteger(value.prototypeTempEntryCount) &&
    isNonNegativeInteger(value.prototypeTempBytes) &&
    isNonNegativeInteger(value.prototypeTempResidueCount) &&
    value.outputLocalUri === undefined;
}

export function validateVisionCutoutCapability(
  value: unknown,
): value is VisionCutoutCapability {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Partial<VisionCutoutCapability>;
  if (typeof candidate.ios17OrLater !== 'boolean' ||
      typeof candidate.nativeModuleAvailable !== 'boolean' ||
      typeof candidate.supported !== 'boolean' ||
      typeof candidate.visionApiAvailable !== 'boolean' ||
      !['ios', 'unsupported', 'unknown'].includes(candidate.platform ?? '')) return false;
  if (candidate.supported) {
    return candidate.nativeModuleAvailable && candidate.platform === 'ios' &&
      candidate.ios17OrLater && candidate.visionApiAvailable &&
      candidate.unsupportedReason === undefined &&
      typeof candidate.iosSystemVersion === 'string' && candidate.iosSystemVersion.length > 0 &&
      typeof candidate.hardwareModelIdentifier === 'string' &&
      candidate.hardwareModelIdentifier.length > 0 &&
      ['nominal', 'fair', 'serious', 'critical', 'unknown'].includes(candidate.thermalState ?? '') &&
      candidate.realFixtureAvailability === 'not-provided' &&
      candidate.batteryMetadataOnly === true &&
      ['unknown', 'unplugged', 'charging', 'full'].includes(candidate.batteryState ?? '');
  }
  return ['module-unavailable', 'not-ios', 'ios-version-below-17', 'vision-api-unavailable']
    .includes(candidate.unsupportedReason ?? '');
}

function reduceNativeResult(
  state: VisionCutoutPrototypeState,
  jobId: string,
  result: unknown,
): VisionCutoutPrototypeState {
  if (state.activeJobId !== jobId || !isResultRecord(result) || result.jobId !== jobId) return state;

  if (state.status === 'cancelling') {
    if (result.status === 'cancelling') {
      return state;
    }
    if (
      result.status === 'cancelled' &&
      validateVisionCutoutCancelledResult(result, jobId, state.selectedFixtureId)
    ) {
      return {
        ...state,
        activeJobId: undefined,
        errorCode: result.errorCode ?? 'cancelled',
        result,
        status: 'cancelled',
      };
    }
    return {
      ...state,
      activeJobId: undefined,
      errorCode: result.errorCode ?? 'cancelled',
      result: undefined,
      status: 'cancelled',
    };
  }

  if (state.status !== 'processing') return state;

  if (result.status === 'succeeded') {
    return validateVisionCutoutSucceededResult(result, jobId, state.selectedFixtureId)
      ? { ...state, activeJobId: undefined, errorCode: undefined, result, status: 'succeeded' }
      : invalidResultState(state);
  }

  if (!validateTerminalResult(result, jobId, state.selectedFixtureId)) {
    return invalidResultState(state);
  }

  if (result.status === 'no-subject') {
    return { ...state, activeJobId: undefined, errorCode: result.errorCode, result, status: 'no-subject' };
  }
  if (result.status === 'unsupported') {
    return { ...state, activeJobId: undefined, errorCode: result.unsupportedReason ?? result.errorCode, result, status: 'unsupported' };
  }
  if (result.status === 'cancelled' || result.status === 'cancelling') {
    return { ...state, activeJobId: undefined, errorCode: result.errorCode ?? 'cancelled', result: undefined, status: 'cancelled' };
  }
  return { ...state, activeJobId: undefined, errorCode: result.errorCode ?? 'native-failure', result, status: 'failed' };
}

function validateTerminalResult(
  result: VisionCutoutNativeResult,
  jobId: string,
  fixtureId: VisionCutoutFixtureId,
) {
  return result.jobId === jobId && result.fixtureId === fixtureId &&
    ['no-subject', 'unsupported', 'cancelling', 'cancelled', 'failed'].includes(result.status) &&
    areOrderedTimestamps(result.startedAt, result.finishedAt) &&
    isFiniteNonNegative(result.durationMs) && result.outputLocalUri === undefined &&
    result.outputWidth === undefined && result.outputHeight === undefined &&
    result.outputBytes === undefined && result.mime === undefined && result.alpha === undefined &&
    (result.status === 'unsupported'
      ? result.supported === false && result.unsupportedReason !== undefined
      : result.supported === true);
}

function invalidResultState(state: VisionCutoutPrototypeState): VisionCutoutPrototypeState {
  return {
    ...state,
    activeJobId: undefined,
    errorCode: 'invalid-result-metadata',
    result: undefined,
    status: 'failed',
  };
}

function isBusy(state: VisionCutoutPrototypeState) {
  return state.status === 'checking' || state.status === 'processing' || state.status === 'cancelling';
}

function isResultRecord(value: unknown): value is VisionCutoutNativeResult {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Partial<VisionCutoutNativeResult>;
  return typeof candidate.jobId === 'string' && typeof candidate.status === 'string' &&
    typeof candidate.supported === 'boolean' && typeof candidate.startedAt === 'string' &&
    typeof candidate.finishedAt === 'string' && typeof candidate.durationMs === 'number';
}

function isTimestamp(value: string) {
  return Number.isFinite(Date.parse(value));
}

function areOrderedTimestamps(startedAt: string, finishedAt: string) {
  return isTimestamp(startedAt) && isTimestamp(finishedAt) &&
    Date.parse(finishedAt) >= Date.parse(startedAt);
}

function isFiniteNonNegative(value: number) {
  return Number.isFinite(value) && value >= 0;
}

function isPositiveInteger(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function validateTrueAlpha(value: VisionCutoutNativeResult) {
  return value.alpha === true && value.alphaChannelPresent === true &&
    isPositiveInteger(value.alphaPixelCount) &&
    isPositiveInteger(value.transparentPixelCount) &&
    isPositiveInteger(value.nonTransparentPixelCount) &&
    isNonNegativeInteger(value.alphaMin) && (value.alphaMin ?? 255) < 255 &&
    isNonNegativeInteger(value.alphaMax) && (value.alphaMax ?? 0) <= 255 &&
    (value.alphaMax ?? 0) > 0 &&
    (value.transparentPixelCount ?? 0) <= (value.alphaPixelCount ?? 0) &&
    (value.nonTransparentPixelCount ?? 0) <= (value.alphaPixelCount ?? 0);
}

function validateProcessFootprint(value: VisionCutoutNativeResult) {
  return isPositiveInteger(value.processFootprintBeforeBytes) &&
    isPositiveInteger(value.processFootprintAfterBytes) &&
    isPositiveInteger(value.processFootprintMaxSampledBytes) &&
    (value.processFootprintMaxSampledBytes ?? 0) >= (value.processFootprintBeforeBytes ?? 0) &&
    (value.processFootprintMaxSampledBytes ?? 0) >= (value.processFootprintAfterBytes ?? 0) &&
    isPositiveInteger(value.memorySamplingIntervalMs) &&
    isPositiveInteger(value.memorySampleCount) && (value.memorySampleCount ?? 0) >= 2;
}

function validatePhaseDurations(value: VisionCutoutNativeResult['phaseDurations']) {
  if (!value) return false;
  return [
    value.fixtureRenderMs,
    value.visionRequestMs,
    value.maskedImageGenerationMs,
    value.outputRenderMs,
    value.alphaInspectionMs,
    value.pngEncodingMs,
    value.tempFileWriteMs,
  ].every((duration) => typeof duration === 'number' && isFiniteNonNegative(duration));
}

function isPrototypeFileUri(value: string) {
  return value.startsWith('file://') && value.includes('/vision-cutout-prototype/') &&
    !value.includes('..') && !value.includes('://', 'file://'.length);
}
