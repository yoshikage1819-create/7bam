import type {
  VisionCutoutCapability,
  VisionCutoutClient,
  VisionCutoutNativeModule,
  VisionCutoutNativeResult,
} from './VisionCutout.types.ts';

const unavailableCapability = Object.freeze({
  ios17OrLater: false,
  nativeModuleAvailable: false,
  platform: 'unknown',
  supported: false,
  unsupportedReason: 'module-unavailable',
  visionApiAvailable: false,
} satisfies VisionCutoutCapability);

export function createVisionCutoutClient(
  nativeModule: VisionCutoutNativeModule | null,
  platform: VisionCutoutCapability['platform'] = 'unknown',
): VisionCutoutClient {
  if (nativeModule) {
    return nativeModule;
  }

  return {
    async cancel(jobId) {
      return unavailableResult(jobId, 'cancelled');
    },
    async cleanup(jobId) {
      return unavailableResult(jobId, 'cleaned');
    },
    async getCapability() {
      return platform === 'unknown'
        ? unavailableCapability
        : { ...unavailableCapability, platform };
    },
    async startSyntheticCutout(fixtureId, jobId) {
      return unavailableResult(jobId, 'unsupported', fixtureId);
    },
  };
}

function unavailableResult(
  jobId: string,
  status: VisionCutoutNativeResult['status'],
  fixtureId?: string,
): VisionCutoutNativeResult {
  const timestamp = new Date().toISOString();
  return {
    durationMs: 0,
    errorCode: 'module-unavailable',
    finishedAt: timestamp,
    fixtureId,
    jobId,
    startedAt: timestamp,
    status,
    supported: false,
    unsupportedReason: 'module-unavailable',
  };
}
