// Lenses of the GIF camera. Where the phone shares its ultra wide camera with
// the browser (iPhone Safari lists it as "Back Ultra Wide Camera", in Japanese
// "背面超広角カメラ"), 0.5x is that real lens and 1x/2x/3x are the main camera
// as it is, twice and three times closer. Elsewhere every lens is cut from one
// picture: 0.5x is all of it and 1x a closer middle part.

export type Lens = 0.5 | 1 | 2 | 3;
export const lenses: readonly Lens[] = [0.5, 1, 2, 3];

// Without an ultra wide camera, 1x is this much closer than the whole picture.
export const closeUp = 1.45;

export function lensZoom(lens: Lens, realUltraWide: boolean) {
  if (realUltraWide) return lens === 0.5 ? 1 : lens;
  return lens === 0.5 ? 1 : closeUp * lens;
}

type CameraDevice = { deviceId: string; kind: string; label: string };

// The back ultra wide camera among the browser's cameras, if it names one.
export function findUltraWideCamera(devices: readonly CameraDevice[]) {
  const found = devices.find(
    (device) =>
      device.kind === 'videoinput' &&
      device.deviceId !== '' &&
      /ultra\s*wide|超広角/i.test(device.label) &&
      !/front|前面/i.test(device.label),
  );
  return found?.deviceId;
}
