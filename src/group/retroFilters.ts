// Retro camera looks for loop GIFs. Each look first lowers the resolution
// (px: how many output pixels one picture pixel covers), then changes the
// colours pixel by pixel. Text and scan lines are drawn afterwards by the
// camera (see overlay). The numbers come from the 2026-12-16 prototype.

export type RetroFilterId =
  | 'plain'
  | 'disposable'
  | 'toy'
  | 'video8'
  | 'flip-phone'
  | 'four-tone'
  | 'instant'
  | 'mono';

export type RetroOverlay = 'date-stamp' | 'video8';

type Rgb = [number, number, number];
type ColorStep = (r: number, g: number, b: number, l: number, x: number, y: number, w: number, h: number) => Rgb;

export type RetroFilter = {
  id: RetroFilterId;
  label: string;
  // Output pixels per picture pixel, measured on a 210 px wide frame.
  px: number;
  color?: ColorStep;
  // Red taken from this many pixels to the left, blue from one to the right.
  chroma?: number;
  // Four greens with an ordered dither, like an old handheld game screen.
  fourTone?: boolean;
  vignette?: number;
  grain?: number;
  overlay?: RetroOverlay;
};

const quantize = (value: number) => Math.round(value / 51) * 51;

export const retroFilters: readonly RetroFilter[] = Object.freeze([
  // A normal phone picture, only a little fewer pixels (240 x 320 in a 300 x 400 GIF).
  { id: 'plain', label: 'そのまま', px: 0.875 },
  {
    color: (r, g, b, l) => {
      let red = r * 1.1 + 8;
      let green = g * 1.03 + 4;
      const blue = b * 0.86;
      if (l < 80) green += 8;
      red = (red - 128) * 1.15 + 128;
      green = (green - 128) * 1.15 + 128;
      return [red, green, (blue - 128) * 1.12 + 128];
    },
    grain: 16,
    id: 'disposable',
    label: '使い捨て',
    overlay: 'date-stamp',
    px: 1.7,
    vignette: 0.45,
  },
  {
    color: (r, g, b, l, x, y, w, h) => {
      const saturation = 1.45;
      let red = l + (r - l) * saturation;
      const green = l + (g - l) * saturation;
      let blue = l + (b - l) * saturation;
      if (l < 90) {
        red -= 18;
        blue += 14;
      }
      if (l > 170) blue -= 30;
      // A warm light leak from the left edge.
      const leak = Math.max(0, 1 - x / (w * 0.38)) * Math.max(0, 1 - Math.abs(y / h - 0.35) * 1.6);
      return [red + leak * 110, green + leak * 40, blue];
    },
    id: 'toy',
    label: 'トイカメラ',
    px: 2,
    vignette: 0.9,
  },
  {
    chroma: 2,
    color: (r, g, b, l) => [l + (r - l) * 0.8 + 10, l + (g - l) * 0.8 + 8, l + (b - l) * 0.8 + 14],
    grain: 8,
    id: 'video8',
    label: 'ビデオ8',
    overlay: 'video8',
    px: 2.6,
  },
  {
    color: (r, g, b) => [quantize(r * 1.08 + 6), quantize(g * 1.05 + 10), quantize(b * 1.02 + 16)],
    grain: 6,
    id: 'flip-phone',
    label: 'ガラケー',
    px: 4,
  },
  { fourTone: true, id: 'four-tone', label: '4階調ドット', px: 2.8 },
  {
    color: (r, g, b, l) => {
      const fade = (value: number) => value * 0.78 + 34;
      const red = fade(l + (r - l) * 0.82) + 6;
      const green = fade(l + (g - l) * 0.82) + 2;
      const blue = fade(l + (b - l) * 0.82) + (l < 100 ? 10 : -4);
      return [red, green, blue];
    },
    grain: 6,
    id: 'instant',
    label: 'インスタント',
    px: 1.4,
    vignette: 0.3,
  },
  {
    color: (_r, _g, _b, l) => {
      const value = (l - 128) * 1.35 + 128;
      return [value, value, value];
    },
    grain: 28,
    id: 'mono',
    label: 'モノクロ',
    px: 1.5,
  },
]);

export const defaultRetroFilterId: RetroFilterId = 'disposable';

export function findRetroFilter(id: RetroFilterId): RetroFilter {
  return retroFilters.find((filter) => filter.id === id) ?? retroFilters[0];
}

// The prototype's frame was 210 px wide; px is scaled to the real width so a
// look stays the same at another size.
const prototypeWidth = 210;

export function lowResolution(filter: RetroFilter, width: number, height: number) {
  const scale = width / prototypeWidth;
  const factor = filter.px * scale;
  return {
    height: Math.max(8, Math.round(height / factor)),
    width: Math.max(8, Math.round(width / factor)),
  };
}

const fourTones: readonly Rgb[] = [
  [15, 56, 15],
  [48, 98, 48],
  [139, 172, 15],
  [155, 188, 15],
];
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const clamp = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value);

// Changes the low resolution picture in place. wide: the 0.5x lens, which
// darkens the corners a little. random gives 0..1 (Math.random in the app).
export function filterPixels(
  filter: RetroFilter,
  data: Uint8ClampedArray,
  width: number,
  height: number,
  wide: boolean,
  random: () => number = Math.random,
) {
  const source = filter.chroma ? new Uint8ClampedArray(data) : undefined;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      let r = data[index];
      let g = data[index + 1];
      let b = data[index + 2];
      if (source && filter.chroma) {
        const left = (y * width + Math.max(0, x - filter.chroma)) * 4;
        const right = (y * width + Math.min(width - 1, x + 1)) * 4;
        r = source[left];
        b = source[right + 2];
      }
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      if (filter.fourTone) {
        const level = (l / 255) * 3 + (bayer[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.9;
        const tone = fourTones[Math.max(0, Math.min(3, Math.round(level)))];
        data[index] = tone[0];
        data[index + 1] = tone[1];
        data[index + 2] = tone[2];
        continue;
      }
      if (filter.color) [r, g, b] = filter.color(r, g, b, l, x, y, width, height);
      if (wide || filter.vignette) {
        const dx = x / width - 0.5;
        const dy = y / height - 0.5;
        const distance = dx * dx + dy * dy;
        const keep = 1 - (filter.vignette ?? 0) * distance * 1.6 - (wide ? 0.25 * distance : 0);
        r *= keep;
        g *= keep;
        b *= keep;
      }
      if (filter.grain) {
        const noise = (random() - 0.5) * filter.grain;
        r += noise;
        g += noise;
        b += noise;
      }
      data[index] = clamp(r);
      data[index + 1] = clamp(g);
      data[index + 2] = clamp(b);
    }
  }
}

const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// The orange date a disposable camera prints in the corner: '26 12 16.
export function dateStampText(date: Date) {
  return `'${String(date.getFullYear()).slice(2)} ${date.getMonth() + 1} ${date.getDate()}`;
}

// The camcorder's date line: DEC.16 2026.
export function video8DateText(date: Date) {
  return `${months[date.getMonth()]}.${date.getDate()} ${date.getFullYear()}`;
}

// The camcorder's running time from the start of the recording.
export function video8TimeText(elapsedMs: number) {
  return `0:00:${String(Math.floor(elapsedMs / 1000) % 60).padStart(2, '0')}`;
}
