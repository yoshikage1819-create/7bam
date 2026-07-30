export type VideoMeasurementStatus =
  | 'succeeded'
  | 'cancelling'
  | 'cancelled'
  | 'failed'
  | 'cleaned'
  | 'unsupported';

export type VideoMeasurementRequest = {
  durationMs: number;
  fixtureRootUrl: string;
  fixtureUrl: string;
  jobId: string;
  thumbnailTimeMs: number;
  trimStartMs: number;
};

export type VideoMeasurementCleanupEvidence = {
  allAbsent: boolean;
  capturedAt: string;
  clipExists: boolean;
  jobDirectoryExists: boolean;
  partialFileExists: boolean;
  residueBytes: number;
  residueCount: number;
  thumbnailExists: boolean;
};

export type VideoMeasurementPhaseTimings = {
  cleanupMs: number;
  clipInspectionMs: number;
  exportMs: number;
  prepareMs: number;
  thumbnailInspectionMs: number;
  thumbnailMs: number;
  totalMs: number;
};

export type VideoMeasurementProcessFootprint = {
  afterBytes: number;
  beforeBytes: number;
  maxSampledBytes: number;
  sampleCount: number;
  samplingIntervalMs: number;
};

export type VideoMeasurementDeviceEvidence = {
  batteryLevelFraction?: number;
  batteryMetadataOnly: true;
  batteryState: 'unknown' | 'unplugged' | 'charging' | 'full';
  hardwareModelIdentifier: string;
  iosSystemVersion: string;
  thermalState: 'nominal' | 'fair' | 'serious' | 'critical' | 'unknown';
};

export type VideoMeasurementPrivacyEvidence = {
  locationMetadataKeys: string[];
  passed: boolean;
  unclassifiedMetadataKeys: string[];
  userIdentifyingMetadataKeys: string[];
};

export type VideoMeasurementClipEvidence = {
  aspectRatioPreserved: boolean;
  audioCodec?: string;
  audioPresent: boolean;
  bytes: number;
  color: {
    bitDepth?: number;
    bitDepthEvidence: 'measured' | 'unavailable';
    matrixTag: string;
    primariesTag: string;
    sdr: boolean;
    transferTag: string;
  };
  container: 'mp4';
  displayHeight: number;
  displayWidth: number;
  durationMs: number;
  encodedHeight: number;
  encodedWidth: number;
  frameRate: number;
  metadataKeys: string[];
  neverUpscaled: boolean;
  orientation: {
    applied: boolean;
    displayMatchesEncoded: boolean;
    outputTransformIdentity: boolean;
  };
  privacy: VideoMeasurementPrivacyEvidence;
  profileConforms: boolean;
  signature: {
    compatibleBrands: string[];
    majorBrand: string;
    matchesMp4: boolean;
    type: 'iso-bmff-ftyp';
  };
  sourceAudioPresent: boolean;
  videoCodec: string;
};

export type VideoMeasurementThumbnailEvidence = {
  bytes: number;
  embeddedMetadataKeys: string[];
  format: 'jpeg';
  height: number;
  metadataKeys: string[];
  orientationApplied: boolean;
  privacy: VideoMeasurementPrivacyEvidence;
  profileConforms: boolean;
  signatureMatches: boolean;
  width: number;
};

export type VideoMeasurementCancellationEvidence = {
  finishedAt: string;
  idempotent: boolean;
  lateResultSuppressed: boolean;
  latencyMs: number;
  requestedAt: string;
  terminal: boolean;
};

export type VideoMeasurementNativeResult = {
  cancellation?: VideoMeasurementCancellationEvidence;
  cleanup: VideoMeasurementCleanupEvidence;
  clip?: VideoMeasurementClipEvidence;
  device?: VideoMeasurementDeviceEvidence;
  durationMs: number;
  errorCode?: string;
  finishedAt: string;
  jobId: string;
  m5Passed: false;
  measurementOnly: true;
  phaseTimings?: VideoMeasurementPhaseTimings;
  processFootprint?: VideoMeasurementProcessFootprint;
  promotionEligible: false;
  schemaVersion: 1;
  startedAt: string;
  status: VideoMeasurementStatus;
  supported: boolean;
  thumbnail?: VideoMeasurementThumbnailEvidence;
  uploadAllowed: false;
};

export type VideoMeasurementNativeModule = {
  cancel(jobId: string): Promise<VideoMeasurementNativeResult>;
  cleanup(jobId: string): Promise<VideoMeasurementNativeResult>;
  discard(jobId: string): Promise<VideoMeasurementNativeResult>;
  startMeasurement(
    request: VideoMeasurementRequest,
  ): Promise<VideoMeasurementNativeResult>;
};

export type VideoMeasurementClient = VideoMeasurementNativeModule;
