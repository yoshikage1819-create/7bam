import { getStroke } from 'perfect-freehand';

import type { DoodlePoint, InkColor, PenColor, PenSize } from './strokeSchema.ts';

// How a line is drawn: a filled outline whose width follows the speed of the
// hand (fast is thinner, slow is fuller) with tapered ends, like a real pen.
// Sizes are for a Page 390 units wide and scale with the output.
const referenceWidth = 390;

export const penColorValues: Readonly<Record<PenColor, string>> = Object.freeze({
  black: '#111111',
  blue: '#2F6BFF',
  green: '#22B573',
  orange: '#FF8A1F',
  pink: '#FF5FA2',
  purple: '#8B5CF6',
  red: '#F0373E',
  sky: '#38C6F4',
  white: '#FFFFFF',
  yellow: '#FFD23F',
});

export const penColorNames: Readonly<Record<PenColor, string>> = Object.freeze({
  black: '黒',
  blue: '青',
  green: '緑',
  orange: 'オレンジ',
  pink: 'ピンク',
  purple: '紫',
  red: '赤',
  sky: '水色',
  white: '白',
  yellow: '黄',
});

export const penSizeWidths: Readonly<Record<PenSize, number>> = Object.freeze({
  bold: 9,
  medium: 4.5,
  thin: 2.5,
});

export const penSizeNames: Readonly<Record<PenSize, string>> = Object.freeze({
  bold: '太い',
  medium: 'ふつう',
  thin: '細い',
});

// The ink of the older two-colour pen, as one of the pen colours.
export function penColorOfInk(ink: InkColor | undefined): PenColor {
  return ink === 'black' ? 'black' : 'white';
}

type Pixel = readonly [number, number];

function formatNumber(value: number) {
  const rounded = Number(value.toFixed(2));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function pointText([x, y]: Pixel) {
  return `${formatNumber(x)} ${formatNumber(y)}`;
}

// A closed shape through the outline points, as quadratic curves through the
// midpoints so its edge is smooth.
export function outlineToSvgPath(outline: readonly Pixel[]) {
  if (outline.length < 3) return '';
  const midpoint = (a: Pixel, b: Pixel): Pixel => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let path = `M ${pointText(midpoint(outline[0], outline[1]))}`;
  for (let index = 1; index < outline.length; index += 1) {
    const control = outline[index];
    const following = outline[(index + 1) % outline.length];
    path += ` Q ${pointText(control)} ${pointText(midpoint(control, following))}`;
  }
  return `${path} Z`;
}

// A pen of line width w draws a shape about 1.6 w wide where the hand is slow.
const pressureSize = 1.6;

// The filled outline of a line drawn at `width` x `height` pixels with a pen
// whose line width is `baseWidth` units. `finished` is false while the finger is still down.
export function strokeOutlinePath(
  points: readonly DoodlePoint[],
  width: number,
  height: number,
  baseWidth: number,
  finished = true,
) {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) return '';
  if (!Number.isFinite(baseWidth) || baseWidth <= 0 || points.length === 0) return '';
  const scale = width / referenceWidth;
  const size = baseWidth * pressureSize * scale;
  const pixels = points.map(({ x, y }) => [x * width, y * height] as [number, number]);
  if (!pixels.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) return '';
  if (pixels.length === 1) {
    // A tap: a round dot.
    const [x, y] = pixels[0];
    const r = size * 0.55;
    return `M ${pointText([x - r, y])} A ${formatNumber(r)} ${formatNumber(r)} 0 1 0 ${pointText([x + r, y])} A ${formatNumber(r)} ${formatNumber(r)} 0 1 0 ${pointText([x - r, y])} Z`;
  }
  const outline = getStroke(pixels, {
    end: { cap: true, taper: size * 2 },
    last: finished,
    simulatePressure: true,
    size,
    smoothing: 0.6,
    start: { cap: true, taper: size },
    streamline: 0.45,
    thinning: 0.55,
  });
  return outlineToSvgPath(outline as Pixel[]);
}
