export const visionCutoutFixtureIds = [
  'foreground-shape',
  'multiple-shapes',
  'low-contrast',
  'no-subject',
] as const;

export type VisionCutoutFixtureId = (typeof visionCutoutFixtureIds)[number];

export type VisionCutoutUnsupportedReason =
  | 'module-unavailable'
  | 'not-ios'
  | 'ios-version-below-17'
  | 'vision-api-unavailable';

export type VisionCutoutCapability = {
  ios17OrLater: boolean;
  nativeModuleAvailable: boolean;
  platform: 'ios' | 'unsupported' | 'unknown';
  supported: boolean;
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

export type VisionCutoutNativeResult = {
  alpha?: boolean;
  durationMs: number;
  errorCode?: string;
  finishedAt: string;
  fixtureId?: string;
  inputHeight?: number;
  inputWidth?: number;
  jobId: string;
  mime?: 'image/png';
  outputBytes?: number;
  outputHeight?: number;
  outputLocalUri?: string;
  outputWidth?: number;
  startedAt: string;
  status: VisionCutoutNativeStatus;
  supported: boolean;
  unsupportedReason?: VisionCutoutUnsupportedReason;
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
