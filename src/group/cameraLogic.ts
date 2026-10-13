// Pure helpers of the Camera page. Nothing here touches React or the browser,
// so they can be tested directly.

export const frameAspect = { height: 4, width: 3 } as const;
export const maxPhotoEdge = 1280;
export const photoJpegQuality = 0.82;
// Milliseconds after which a camera that has not started is treated as unavailable.
export const cameraStartTimeoutMs = 8000;

export type CropRect = { height: number; width: number; x: number; y: number };
export type PixelSize = { height: number; width: number };

// The part of a video frame that "object-fit: cover" shows inside a frame of
// the given aspect (default 3:4 portrait), in source pixels. Undefined when
// the video has no size yet.
export function coverCropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspectWidth: number = frameAspect.width,
  aspectHeight: number = frameAspect.height,
): CropRect | undefined {
  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    aspectWidth <= 0 ||
    aspectHeight <= 0
  ) {
    return undefined;
  }
  const target = aspectWidth / aspectHeight;
  const source = sourceWidth / sourceHeight;
  let width = sourceWidth;
  let height = sourceHeight;
  if (source > target) {
    // Wider than the frame: the sides are cut off.
    width = Math.min(sourceWidth, Math.round(sourceHeight * target));
  } else if (source < target) {
    // Taller than the frame: the top and bottom are cut off.
    height = Math.min(sourceHeight, Math.round(sourceWidth / target));
  }
  width = Math.max(1, width);
  height = Math.max(1, height);
  return {
    height,
    width,
    x: Math.floor((sourceWidth - width) / 2),
    y: Math.floor((sourceHeight - height) / 2),
  };
}

// The size of the saved photo: the crop, scaled down (never up) so that the
// long edge is at most `maxEdge`.
export function outputSize(
  cropWidth: number,
  cropHeight: number,
  maxEdge: number = maxPhotoEdge,
): PixelSize {
  const longEdge = Math.max(cropWidth, cropHeight);
  const scale = longEdge > maxEdge && longEdge > 0 ? maxEdge / longEdge : 1;
  return {
    height: Math.max(1, Math.round(cropHeight * scale)),
    width: Math.max(1, Math.round(cropWidth * scale)),
  };
}

export type CameraErrorKind = 'denied' | 'failed' | 'no-camera';

// A getUserMedia failure by its DOMException name. Accepts the name or the
// error itself.
export function classifyCameraError(error: unknown): CameraErrorKind {
  const name =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'name' in error
        ? String((error as { name: unknown }).name)
        : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'no-camera';
    default:
      return 'failed';
  }
}

export function cameraUnavailableLines(kind: CameraErrorKind): string[] {
  const lines = ['カメラを使えません。写真をえらんで投稿できます。'];
  if (kind === 'denied') {
    lines.push('カメラを使うには、ブラウザの設定でこのサイトのカメラを許可してください。');
  }
  return lines;
}

export type CameraFacing = 'environment' | 'user';

export function otherFacing(facing: CameraFacing): CameraFacing {
  return facing === 'environment' ? 'user' : 'environment';
}

// Width of the 3:4 frame that leaves `reservedHeight` for everything else on
// the page, within the page's side margins.
export function fitFrameWidth(
  availableWidth: number,
  availableHeight: number,
  reservedHeight: number,
  options: { maxWidth?: number; minWidth?: number; sideMargin?: number } = {},
): number {
  const { maxWidth = 420, minWidth = 150, sideMargin = 24 } = options;
  const byWidth = availableWidth - sideMargin * 2;
  const byHeight =
    ((availableHeight - reservedHeight) * frameAspect.width) / frameAspect.height;
  const fitted = Math.min(byWidth, byHeight, maxWidth);
  if (!Number.isFinite(fitted)) return minWidth;
  return Math.floor(Math.max(minWidth, fitted));
}

// The magnifications the Camera page offers.
export const zoomLevels = [1, 2, 3] as const;
export type ZoomLevel = (typeof zoomLevels)[number];
export type ZoomRange = { max: number; min: number };

// How a magnification is reached: as much as the camera itself can do (its
// own zoom range, where the browser reports one), and the rest by showing and
// saving a smaller middle part of the picture. `hardware` is the value to ask
// the camera for; it is left out when the camera cannot zoom.
export function planZoom(
  level: number,
  range?: ZoomRange,
): { digital: number; hardware?: number } {
  const wanted = Number.isFinite(level) && level > 1 ? level : 1;
  if (
    !range ||
    !Number.isFinite(range.min) ||
    !Number.isFinite(range.max) ||
    range.min <= 0 ||
    range.max <= range.min
  ) {
    return { digital: wanted };
  }
  // "1x" is the camera's normal view, also where it could go wider than that.
  const base = Math.min(range.max, Math.max(1, range.min));
  const hardware = Math.min(range.max, base * wanted);
  return { digital: Math.max(1, wanted / (hardware / base)), hardware };
}

// The middle part of a crop that a digital magnification shows.
export function zoomCropRect(rect: CropRect, digital: number): CropRect {
  if (!Number.isFinite(digital) || digital <= 1) return rect;
  const width = Math.max(1, Math.round(rect.width / digital));
  const height = Math.max(1, Math.round(rect.height / digital));
  return {
    height,
    width,
    x: rect.x + Math.floor((rect.width - width) / 2),
    y: rect.y + Math.floor((rect.height - height) / 2),
  };
}
