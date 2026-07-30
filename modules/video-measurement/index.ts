import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import { createVideoMeasurementClient } from './src/VideoMeasurementModule.ts';
import type { VideoMeasurementNativeModule } from './src/VideoMeasurement.types.ts';

const nativeModule =
  requireOptionalNativeModule<VideoMeasurementNativeModule>('VideoMeasurement');

export const videoMeasurementClient = createVideoMeasurementClient(
  nativeModule,
  Platform.OS === 'ios' ? 'ios' : 'unsupported',
);

export * from './src/VideoMeasurement.types.ts';
