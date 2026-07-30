import type {
  VideoMeasurementClient,
  VideoMeasurementCleanupEvidence,
  VideoMeasurementNativeModule,
  VideoMeasurementNativeResult,
} from './VideoMeasurement.types.ts';

const unavailableCleanup = Object.freeze({
  allAbsent: true,
  capturedAt: '1970-01-01T00:00:00.000Z',
  clipExists: false,
  jobDirectoryExists: false,
  partialFileExists: false,
  residueBytes: 0,
  residueCount: 0,
  thumbnailExists: false,
} satisfies VideoMeasurementCleanupEvidence);

export function createVideoMeasurementClient(
  nativeModule: VideoMeasurementNativeModule | null,
  platform: 'ios' | 'unsupported' | 'unknown' = 'unknown',
): VideoMeasurementClient {
  if (nativeModule) return nativeModule;

  return {
    async cancel(jobId) {
      return unavailableResult(jobId, 'cancelled', platform);
    },
    async cleanup(jobId) {
      return unavailableResult(jobId, 'cleaned', platform);
    },
    async discard(jobId) {
      return unavailableResult(jobId, 'cleaned', platform);
    },
    async startMeasurement(request) {
      return unavailableResult(request.jobId, 'unsupported', platform);
    },
  };
}

function unavailableResult(
  jobId: string,
  status: VideoMeasurementNativeResult['status'],
  platform: 'ios' | 'unsupported' | 'unknown',
): VideoMeasurementNativeResult {
  const timestamp = new Date().toISOString();
  return {
    cleanup: { ...unavailableCleanup, capturedAt: timestamp },
    durationMs: 0,
    errorCode:
      platform === 'unsupported' ? 'not-ios' : 'native-module-unavailable',
    finishedAt: timestamp,
    jobId,
    m5Passed: false,
    measurementOnly: true,
    promotionEligible: false,
    schemaVersion: 1,
    startedAt: timestamp,
    status,
    supported: false,
    uploadAllowed: false,
  };
}
