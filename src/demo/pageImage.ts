import { penColorValues, penSizeWidths, strokeOutlinePath } from '../doodle/brush.ts';
import type { DoodleStroke, InkColor, PenColor, PenSize } from '../doodle/strokeSchema.ts';
import {
  designColors,
  designFontFamily,
  designFontWeight,
  measureDesignText,
  monoValue,
  type DesignTextBox,
  type PageDesignText,
} from '../stickers/pageDesign.ts';
import {
  inkColorValues,
  resolveStickerParts,
  stickerImageUrl,
  type StickerDrawPart,
} from '../stickers/stickerGraphics.ts';
import { handFontFamily, measureHandText, type HandTextBox } from '../stickers/handText.ts';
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
  // The dark edge around a white line, drawn behind its filled shape.
  outlineBorder: 3,
  penColor: '#FFFFFF',
  penWidth: 4,
  referenceWidth: 390,
  stickerBorderWidth: 9,
  stickerSizeRatio: 0.22,
});

export type PagePen = { color: string; outline: boolean; width: number };

// The pen a line is drawn with: white with a dark outline so that it shows on
// any photo, or plain black ink. A line without its own ink uses the Page's.
export function pagePen(ink: 'black' | 'white' | undefined): PagePen {
  return ink === 'black'
    ? { color: '#111111', outline: false, width: 3 }
    : { color: pageStyle.penColor, outline: true, width: pageStyle.penWidth };
}

// The pen chosen in the editor: a colour and a size. Without a colour it is
// the older black / white pen; without a size, that pen's own width.
export function choicePen(
  color: PenColor | undefined,
  size: PenSize | undefined,
  ink: InkColor | undefined,
): PagePen {
  const base = color === undefined ? pagePen(ink) : {
    color: penColorValues[color],
    outline: color === 'white',
    width: penSizeWidths.medium,
  };
  return size === undefined ? base : { ...base, width: penSizeWidths[size] };
}

// The pen a saved line is drawn with. A line without its own ink uses the Page's.
export function strokePen(stroke: DoodleStroke, pageInk: InkColor | undefined): PagePen {
  return choicePen(stroke.color, stroke.size, stroke.ink ?? pageInk);
}

// The filled shape of a line at width x height pixels.
export function penPath(
  points: DoodleStroke['points'],
  width: number,
  height: number,
  pen: PagePen,
  finished = true,
) {
  return strokeOutlinePath(points, width, height, pen.width, finished);
}

export type PageImageSticker = {
  // An animated Sticker's picture (its first frame is painted), in the 100 unit box.
  image?: string;
  parts: readonly StickerDrawPart[];
  // Handwritten words, drawn with the handwriting typeface.
  text?: { box: HandTextBox; color: string; outline: boolean; value: string };
  rotationDegrees: number;
  // Multiplier from the 100 unit artwork box to output pixels.
  scale: number;
  x: number;
  y: number;
};

export type PageImageText = { box: DesignTextBox; text: PageDesignText; x: number; y: number };

export type PageImagePlan = {
  height: number;
  lineScale: number;
  pen: PagePen;
  // Present when the Page has a design: the paper colour.
  paper?: string;
  // Where the photo is painted, in output pixels.
  photo: { height: number; mono: boolean; width: number; x: number; y: number };
  texts: readonly PageImageText[];
  stickers: readonly PageImageSticker[];
  strokes: readonly { d: string; pen: PagePen }[];
  width: number;
};

// Everything needed to paint a Page at a given pixel width, in paint order.
export function buildPageImagePlan(
  snapshot: PageDecorationSnapshot,
  width: number,
): PageImagePlan | undefined {
  if (!Number.isFinite(width) || width <= 0) return undefined;
  const height = Math.round(width / pageStyle.aspectRatio);
  const pageInk = snapshot.design?.ink;
  const strokes = snapshot.doodleLayer.strokes
    .slice()
    .sort((left, right) => left.createdOrder - right.createdOrder)
    .map((stroke) => ({
      pen: strokePen(stroke, pageInk),
      points: stroke.points,
    }))
    .map(({ pen, points }) => ({ d: penPath(points, width, height, pen), pen }))
    .filter((stroke) => stroke.d.length > 0);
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
    const ink = placement.ink ?? 'black';
    const image = stickerImageUrl(definition.graphicKey);
    stickers.push({
      ...(image ? { image } : {}),
      parts: resolveStickerParts(definition.graphicKey, ink),
      rotationDegrees: placement.rotationDegrees,
      // The words are measured in output pixels, so they are not scaled again.
      scale: placement.text === undefined ? placement.scale * unit : 1,
      ...(placement.text === undefined
        ? {}
        : {
            text: {
              box: measureHandText(placement.text, placement.scale, width),
              color: inkColorValues[ink],
              outline: ink === 'white',
              value: placement.text,
            },
          }),
      x: placement.x * width,
      y: placement.y * height,
    });
  }
  const design = snapshot.design;
  const photo = design
    ? {
        height: Math.round(design.frame.height * height),
        mono: design.tone === 'mono',
        width: Math.round(design.frame.width * width),
        x: Math.round(design.frame.x * width),
        y: Math.round(design.frame.y * height),
      }
    : { height, mono: false, width, x: 0, y: 0 };
  const texts = (design?.texts ?? []).map((text) => ({
    box: measureDesignText(text, width),
    text,
    x: text.x * width,
    y: text.y * height,
  }));
  return {
    height,
    lineScale: width / pageStyle.referenceWidth,
    pen: pagePen(design?.ink),
    ...(design ? { paper: designColors[design.paper] } : {}),
    photo,
    stickers,
    strokes,
    texts,
    width,
  };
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

// Web only: paints the photo (on its paper, with its type, when the Page has
// a design), the lines, and the Stickers into one JPEG.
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
  // Pictures of animated Stickers; one that fails to load is left out.
  const stickerImages = new Map<string, HTMLImageElement>();
  await Promise.all(
    [...new Set(plan.stickers.flatMap((sticker) => (sticker.image ? [sticker.image] : [])))].map((uri) =>
      loadImage(uri).then(
        (loaded) => stickerImages.set(uri, loaded),
        () => undefined,
      ),
    ),
  );
  // The handwriting typeface loads on first use; wait for it so the image
  // does not fall back to a plain one.
  const words = plan.stickers.flatMap((sticker) => (sticker.text ? [sticker.text.value] : []));
  if (words.length > 0 && document.fonts?.load) {
    await document.fonts.load(`40px ${handFontFamily}`, words.join('')).catch(() => undefined);
  }
  const source = coverSourceRect(
    image.naturalWidth,
    image.naturalHeight,
    plan.photo.width,
    plan.photo.height,
  );
  if (!source) return undefined;
  if (plan.paper) {
    context.fillStyle = plan.paper;
    context.fillRect(0, 0, plan.width, plan.height);
  }
  context.drawImage(
    image,
    source.x,
    source.y,
    source.width,
    source.height,
    plan.photo.x,
    plan.photo.y,
    plan.photo.width,
    plan.photo.height,
  );
  if (plan.photo.mono) {
    // Pixel by pixel: canvas filters are missing in some phone browsers.
    const pixels = context.getImageData(plan.photo.x, plan.photo.y, plan.photo.width, plan.photo.height);
    const data = pixels.data;
    for (let offset = 0; offset < data.length; offset += 4) {
      const value = monoValue(data[offset], data[offset + 1], data[offset + 2]);
      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
    }
    context.putImageData(pixels, plan.photo.x, plan.photo.y);
  }

  for (const item of plan.texts) {
    context.save();
    context.translate(item.x, item.y);
    context.rotate((item.text.rotation * Math.PI) / 180);
    if (item.box.band && item.text.band !== 'none') {
      context.fillStyle = designColors[item.text.band];
      context.fillRect(item.box.band.x, item.box.band.y, item.box.band.width, item.box.band.height);
    }
    context.font = `${designFontWeight} ${item.box.fontSize}px ${designFontFamily}`;
    context.textBaseline = 'alphabetic';
    context.fillStyle = designColors[item.text.color];
    // Drawn to the measured width, like the on-screen line.
    const natural = context.measureText(item.text.text).width;
    context.translate(item.box.left, item.box.baselineOffset);
    if (natural > 0) context.scale(item.box.width / natural, 1);
    context.fillText(item.text.text, 0, 0);
    context.restore();
  }

  context.lineCap = 'round';
  context.lineJoin = 'round';
  // Each line is a filled shape; a white one gets a dark edge behind it.
  for (const stroke of plan.strokes) {
    const path = new Path2D(stroke.d);
    if (stroke.pen.outline) {
      context.strokeStyle = pageStyle.outlineColor;
      context.lineWidth = pageStyle.outlineBorder * plan.lineScale;
      context.stroke(path);
    }
    context.fillStyle = stroke.pen.color;
    context.fill(path);
  }

  for (const sticker of plan.stickers) {
    context.save();
    context.translate(sticker.x, sticker.y);
    context.rotate((sticker.rotationDegrees * Math.PI) / 180);
    context.scale(sticker.scale, sticker.scale);
    if (sticker.text) {
      const { box, color, outline, value } = sticker.text;
      context.font = `${box.fontSize}px ${handFontFamily}`;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      if (outline) {
        context.strokeStyle = pageStyle.outlineColor;
        context.lineWidth = box.fontSize * 0.14;
        context.strokeText(value, 0, box.baselineOffset);
      }
      context.fillStyle = color;
      context.fillText(value, 0, box.baselineOffset);
    }
    const picture = sticker.image ? stickerImages.get(sticker.image) : undefined;
    if (picture) context.drawImage(picture, -50, -50, 100, 100);
    for (const part of sticker.parts) {
      const path = new Path2D(part.d);
      context.globalAlpha = part.opacity ?? 1;
      if (part.fill !== 'none') {
        context.fillStyle = part.fill;
        context.fill(path, part.fillRule ?? 'nonzero');
      }
      if (part.stroke) {
        context.strokeStyle = part.stroke;
        context.lineWidth = part.strokeWidth ?? 1;
        context.stroke(path);
      }
    }
    context.globalAlpha = 1;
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
