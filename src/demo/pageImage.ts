import { pointsToSmoothSvgPath } from '../doodle/svgPath.ts';
import { stickerGraphics, type StickerGraphicPart } from '../stickers/stickerGraphics.ts';
import {
  findBundledStickerDefinition,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema.ts';

// How a Page is drawn. Shared by the on-screen canvas and the saved image so
// both always look the same. Line widths are for a Page 390 units wide.
export const pageStyle = Object.freeze({
  aspectRatio: 3 / 4,
  outlineColor: 'rgba(23, 23, 23, 0.55)',
  outlineWidth: 7,
  penColor: '#FFFFFF',
  penWidth: 4,
  referenceWidth: 390,
  stickerBorderWidth: 9,
  stickerSizeRatio: 0.22,
});

export type PageImageSticker = {
  parts: readonly StickerGraphicPart[];
  rotationDegrees: number;
  // Multiplier from the 100 unit artwork box to output pixels.
  scale: number;
  x: number;
  y: number;
};

export type PageImagePlan = {
  height: number;
  lineScale: number;
  stickers: readonly PageImageSticker[];
  strokePaths: readonly string[];
  width: number;
};

// Everything needed to paint a Page at a given pixel width, in paint order.
export function buildPageImagePlan(
  snapshot: PageDecorationSnapshot,
  width: number,
): PageImagePlan | undefined {
  if (!Number.isFinite(width) || width <= 0) return undefined;
  const height = Math.round(width / pageStyle.aspectRatio);
  const strokePaths = snapshot.doodleLayer.strokes
    .slice()
    .sort((left, right) => left.createdOrder - right.createdOrder)
    .map((stroke) => pointsToSmoothSvgPath(stroke.points, width, height))
    .filter((path) => path.length > 0);
  const unit = (Math.min(width, height) * pageStyle.stickerSizeRatio) / 100;
  const stickers: PageImageSticker[] = [];
  const ordered = snapshot.bundledStickerPlacements
    .slice()
    .sort(
      (left, right) =>
        left.zOrder - right.zOrder || left.placementId.localeCompare(right.placementId),
    );
  for (const placement of ordered) {
    const definition = findBundledStickerDefinition(placement.stickerId);
    if (!definition) continue;
    stickers.push({
      parts: stickerGraphics[definition.graphicKey],
      rotationDegrees: placement.rotationDegrees,
      scale: placement.scale * unit,
      x: placement.x * width,
      y: placement.y * height,
    });
  }
  return { height, lineScale: width / pageStyle.referenceWidth, stickers, strokePaths, width };
}

// Source rectangle that fills the Page the way resizeMode "cover" does.
export function coverSourceRect(
  imageWidth: number,
  imageHeight: number,
  targetWidth: number,
  targetHeight: number,
) {
  if (![imageWidth, imageHeight, targetWidth, targetHeight].every((value) => value > 0)) {
    return undefined;
  }
  const targetRatio = targetWidth / targetHeight;
  const imageRatio = imageWidth / imageHeight;
  if (imageRatio > targetRatio) {
    const width = imageHeight * targetRatio;
    return { height: imageHeight, width, x: (imageWidth - width) / 2, y: 0 };
  }
  const height = imageWidth / targetRatio;
  return { height, width: imageWidth, x: 0, y: (imageHeight - height) / 2 };
}

export function pageImageFileName(title: string, pageNumber: number) {
  const safeTitle = title
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 40)
    .trim();
  return `${safeTitle || '7bam'}-${pageNumber}.jpg`;
}

const exportWidth = 1080;

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // Needed for photos served from Storage; harmless for data URIs.
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image load failed'));
    image.src = uri;
  });
}

// Web only: paints the photo, the lines, and the Stickers into one JPEG.
export async function renderPageImage(
  photoUri: string,
  snapshot: PageDecorationSnapshot,
): Promise<Blob | undefined> {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return undefined;
  const plan = buildPageImagePlan(snapshot, exportWidth);
  if (!plan) return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = plan.width;
  canvas.height = plan.height;
  const context = canvas.getContext('2d');
  if (!context) return undefined;

  const image = await loadImage(photoUri);
  const source = coverSourceRect(
    image.naturalWidth,
    image.naturalHeight,
    plan.width,
    plan.height,
  );
  if (!source) return undefined;
  context.drawImage(
    image,
    source.x,
    source.y,
    source.width,
    source.height,
    0,
    0,
    plan.width,
    plan.height,
  );

  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const d of plan.strokePaths) {
    const path = new Path2D(d);
    context.strokeStyle = pageStyle.outlineColor;
    context.lineWidth = pageStyle.outlineWidth * plan.lineScale;
    context.stroke(path);
    context.strokeStyle = pageStyle.penColor;
    context.lineWidth = pageStyle.penWidth * plan.lineScale;
    context.stroke(path);
  }

  for (const sticker of plan.stickers) {
    context.save();
    context.translate(sticker.x, sticker.y);
    context.rotate((sticker.rotationDegrees * Math.PI) / 180);
    context.scale(sticker.scale, sticker.scale);
    for (const part of sticker.parts) {
      const lineArt = part.fill === 'none';
      context.strokeStyle = lineArt ? pageStyle.outlineColor : '#FFFFFF';
      context.lineWidth = lineArt ? (part.strokeWidth ?? 0) + 5 : pageStyle.stickerBorderWidth;
      context.stroke(new Path2D(part.d));
    }
    for (const part of sticker.parts) {
      const path = new Path2D(part.d);
      if (part.fill !== 'none') {
        context.fillStyle = part.fill;
        context.fill(path);
      }
      if (part.stroke) {
        context.strokeStyle = part.stroke;
        context.lineWidth = part.strokeWidth ?? 1;
        context.stroke(path);
      }
    }
    context.restore();
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/jpeg', 0.9);
  });
}

export type SavePageImageResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export type PreparedPageImage = {
  blob: Blob;
  // Missing only in old browsers that cannot build a File; those download.
  file: File | undefined;
};

// Step one: paint the image. Never throws. iOS Safari only allows sharing
// straight from a tap, so this runs on the first tap and the share on the next.
export async function preparePageImage(
  photoUri: string,
  snapshot: PageDecorationSnapshot,
  fileName: string,
): Promise<PreparedPageImage | undefined> {
  try {
    const blob = await renderPageImage(photoUri, snapshot);
    if (!blob || typeof document === 'undefined') return undefined;
    let file: File | undefined;
    try {
      file = new File([blob], fileName, { type: 'image/jpeg' });
    } catch {
      file = undefined;
    }
    return { blob, file };
  } catch {
    return undefined;
  }
}

function downloadPreparedImage(blob: Blob, fileName: string): SavePageImageResult {
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

// Step two: hands the image to the phone's share sheet when it accepts files
// (that is how a photo reaches the camera roll on iOS), otherwise downloads
// it. Call this directly inside a tap handler: nothing is awaited before the
// share call, which iOS requires.
export function deliverPageImage(
  prepared: PreparedPageImage,
  fileName: string,
): Promise<SavePageImageResult> {
  const { blob, file } = prepared;
  if (file && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function') {
    let sharing: Promise<void> | undefined;
    try {
      if (navigator.canShare({ files: [file] })) sharing = navigator.share({ files: [file] });
    } catch {
      sharing = undefined;
    }
    if (sharing) {
      return sharing.then(
        (): SavePageImageResult => 'shared',
        (error: unknown): SavePageImageResult => {
          // Closing the sheet is a choice, not a failure.
          if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
          return downloadPreparedImage(blob, fileName);
        },
      );
    }
  }
  return Promise.resolve(downloadPreparedImage(blob, fileName));
}

export function savePageImageMessage(result: SavePageImageResult): string | undefined {
  switch (result) {
    case 'downloaded':
      return '画像を保存しました';
    case 'failed':
      return '画像を作れませんでした';
    case 'shared':
    case 'cancelled':
      return undefined;
  }
}
