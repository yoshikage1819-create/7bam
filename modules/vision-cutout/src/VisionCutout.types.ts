export const visionCutoutFixtureIds = [
  'foreground-shape',
  'multiple-shapes',
  'low-contrast',
  'no-subject',
  'high-workload',
  'orientation-right',
  'p3-hdr-shape',
  'invalid-fixture',
] as const;

export type VisionCutoutFixtureId = (typeof visionCutoutFixtureIds)[number];

export type VisionCutoutUnsupportedReason =
  | 'module-unavailable'
  | 'not-ios'
  | 'ios-version-below-17'
  | 'vision-api-unavailable';

export type VisionCutoutThermalState =
  | 'nominal'
  | 'fair'
  | 'serious'
  | 'critical'
  | 'unknown';

export type VisionCutoutCapability = {
  batteryLevelFraction?: number;
  batteryMetadataOnly?: true;
  batteryState?: 'unknown' | 'unplugged' | 'charging' | 'full';
  hardwareModelIdentifier?: string;
  ios17OrLater: boolean;
  iosSystemVersion?: string;
  nativeModuleAvailable: boolean;
  platform: 'ios' | 'unsupported' | 'unknown';
  realFixtureAvailability?: 'not-provided';
  supported: boolean;
  thermalState?: VisionCutoutThermalState;
  unsupportedReason?: VisionCutoutUnsupportedReason;
  visionApiAvailable: boolean;
};

export type VisionCutoutNativeStatus =
  | 'succeeded'
  | 'no-subject'
  | 'unsupported'
  | 'cancelling'
  | 'cancelled'
  | 'failed'
  | 'cleaned';

export type VisionCutoutPhaseDurations = Partial<{
  alphaInspectionMs: number;
  fixtureRenderMs: number;
  maskedImageGenerationMs: number;
  outputRenderMs: number;
  pngEncodingMs: number;
  tempFileWriteMs: number;
  visionRequestMs: number;
}>;

export type VisionCutoutNativeResult = {
  alpha?: boolean;
  alphaChannelPresent?: boolean;
  alphaMax?: number;
  alphaMin?: number;
  alphaPixelCount?: number;
  batteryLevelFraction?: number;
  batteryMetadataOnly?: true;
  batteryState?: 'unknown' | 'unplugged' | 'charging' | 'full';
  cancellationFinishedAt?: string;
  cancellationLatencyMs?: number;
  cancellationRequestedAt?: string;
  cleanupOutputAbsent?: boolean;
  durationMs: number;
  errorCode?: string;
  finishedAt: string;
  fixtureColorSpace?: string;
  fixtureDynamicRange?: 'standard' | 'extended';
  fixtureId?: string;
  fixtureOrientation?: 'up' | 'right';
  fixtureSource?: 'synthetic';
  hardwareModelIdentifier?: string;
  inputHeight?: number;
  inputWidth?: number;
  iosSystemVersion?: string;
  jobId: string;
  jobOutputExists?: boolean;
  memorySampleCount?: number;
  memorySamplingIntervalMs?: number;
  mime?: 'image/png';
  nonTransparentPixelCount?: number;
  outputBytes?: number;
  outputHeight?: number;
  outputLocalUri?: string;
  outputWidth?: number;
  phaseDurations?: VisionCutoutPhaseDurations;
  processFootprintAfterBytes?: number;
  processFootprintBeforeBytes?: number;
  processFootprintMaxSampledBytes?: number;
  prototypeTempBytes?: number;
  prototypeTempEntryCount?: number;
  prototypeTempResidueCount?: number;
  realFixtureAvailability?: 'not-provided';
  startedAt: string;
  status: VisionCutoutNativeStatus;
  supported: boolean;
  thermalState?: VisionCutoutThermalState;
  transparentPixelCount?: number;
  unsupportedReason?: VisionCutoutUnsupportedReason;
  visionErrorCode?: number;
  visionErrorDomain?: string;
};

export type VisionCutoutNativeModule = {
  cancel(jobId: string): Promise<VisionCutoutNativeResult>;
  cleanup(jobId: string): Promise<VisionCutoutNativeResult>;
  getCapability(): Promise<VisionCutoutCapability>;
  startSyntheticCutout(
    fixtureId: string,
    jobId: string,
  ): Promise<VisionCutoutNativeResult>;
};

export type VisionCutoutClient = VisionCutoutNativeModule;
