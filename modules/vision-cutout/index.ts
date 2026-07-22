import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import { createVisionCutoutClient } from './src/VisionCutoutModule.ts';
import type { VisionCutoutNativeModule } from './src/VisionCutout.types.ts';

const nativeModule =
  requireOptionalNativeModule<VisionCutoutNativeModule>('VisionCutout');

export const visionCutoutClient = createVisionCutoutClient(
  nativeModule,
  Platform.OS === 'ios' ? 'ios' : 'unsupported',
);

export * from './src/VisionCutout.types.ts';
