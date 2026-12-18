import {
  animatedStickerKeys,
  animatedStickerNames,
  animatedStickerStillUrl,
  animatedStickerUrl,
  type AnimatedStickerKey,
} from './animatedStickers.ts';
import {
  originalStickerKeys,
  originalStickerNames,
  originalStickerParts,
  pixelStickerKeys,
  pixelStickerNames,
  pixelStickerParts,
  type DesignPart,
} from './designParts.ts';
import { emojiStickerKeys, emojiStickerParts, type EmojiStickerKey } from './emojiParts.ts';
import {
  animatedGraphicKey,
  emojiGraphicKey,
  originalGraphicKey,
  pixelGraphicKey,
  type BundledStickerGraphicKey,
} from './stickerSchema.ts';

// Fixed artwork for the bundled Sticker set, drawn in a 100 x 100 box
// centered on (0, 0). Colors belong to each Sticker; there is no palette.
export type StickerGraphicPart = {
  d: string;
  fill: string;
  fillRule?: 'evenodd';
  // Drawn exactly as it is, with no die-cut edge added.
  plain?: boolean;
  // Line art drawn in the placement's ink instead of a fixed colour.
  inked?: boolean;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
};

const ink = '#2B2B2B';

function circlePath(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
}

function starPath(outer: number, inner: number, points: number) {
  const steps = points * 2;
  let d = '';
  for (let index = 0; index < steps; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (Math.PI * index) / points - Math.PI / 2;
    const x = Number((Math.cos(angle) * radius).toFixed(2));
    const y = Number((Math.sin(angle) * radius).toFixed(2));
    d += `${index === 0 ? 'M' : 'L'}${x} ${y} `;
  }
  return `${d}Z`;
}

function flowerParts(): StickerGraphicPart[] {
  const petals: StickerGraphicPart[] = [];
  for (let index = 0; index < 5; index += 1) {
    const angle = (Math.PI * 2 * index) / 5 - Math.PI / 2;
    const cx = Number((Math.cos(angle) * 24).toFixed(2));
    const cy = Number((Math.sin(angle) * 24).toFixed(2));
    petals.push({ d: circlePath(cx, cy, 18), fill: '#FF8FB8' });
  }
  return [...petals, { d: circlePath(0, 0, 13), fill: '#FFD23F' }];
}

// Hand-drawn marks. The wobble is fixed (a seeded sequence), so a mark looks
// the same on every phone and in the saved image.
function wobble(seed: number) {
  let value = seed;
  return (amount: number) => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return Number((((value / 2147483648) - 0.5) * 2 * amount).toFixed(2));
  };
}

function polyline(points: readonly (readonly [number, number])[]) {
  return points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}

const handWidth = 5;

function hand(d: string): StickerGraphicPart {
  return { d, fill: 'none', inked: true, strokeWidth: handWidth };
}

function handRing() {
  const jitter = wobble(11);
  const points: [number, number][] = [];
  for (let index = 0; index <= 56; index += 1) {
    const angle = -2.2 + (index / 56) * Math.PI * 2 * 1.18;
    const grow = 1 + (index / 56) * 0.14;
    points.push([Math.cos(angle) * 40 * grow + jitter(1.2), Math.sin(angle) * 27 * grow + jitter(1.2)]);
  }
  return [hand(polyline(points))];
}

function handUnderline() {
  const jitter = wobble(5);
  const points: [number, number][] = [];
  for (let index = 0; index <= 36; index += 1) {
    const t = index / 36;
    points.push([-46 + 92 * t, Math.sin(t * Math.PI * 6) * 6 + jitter(0.8)]);
  }
  return [hand(polyline(points))];
}

function handScribble() {
  const jitter = wobble(23);
  const points: [number, number][] = [];
  const loops = 6;
  for (let index = 0; index <= loops * 16; index += 1) {
    const t = index / (loops * 16);
    const angle = t * loops * Math.PI * 2;
    points.push([-38 + 76 * t + Math.cos(angle) * 11 + jitter(0.8), Math.sin(angle) * 17 + jitter(0.8)]);
  }
  return [hand(polyline(points))];
}

function handStar() {
  const jitter = wobble(7);
  const points: [number, number][] = [];
  for (let index = 0; index <= 5; index += 1) {
    const angle = -Math.PI / 2 + (index * 4 * Math.PI) / 5;
    points.push([Math.cos(angle) * 42 + jitter(2), Math.sin(angle) * 42 + jitter(2)]);
  }
  points.push([points[1][0] + 4, points[1][1] + 2]);
  return [hand(polyline(points))];
}

function handAsterisk() {
  const jitter = wobble(3);
  return [0, 1, 2].map((index) => {
    const angle = (index * Math.PI) / 3 + 0.2;
    const x = Math.cos(angle) * 36;
    const y = Math.sin(angle) * 36;
    return hand(polyline([[-x + jitter(2), -y + jitter(2)], [x + jitter(2), y + jitter(2)]]));
  });
}

export const stickerGraphics: Readonly<
  Record<BundledStickerGraphicKey, readonly StickerGraphicPart[]>
> = Object.freeze({
  'arrow-v1': [{ d: 'M-44 -9 H8 V-30 L46 0 L8 30 V9 H-44 Z', fill: '#3DB8FF' }],
  'bolt-v1': [{ d: 'M10 -46 L-28 6 H-4 L-12 46 L28 -8 H4 Z', fill: '#FFD23F' }],
  'bubble-v1': [
    {
      d: 'M-44 -28 Q-44 -40 -32 -40 H32 Q44 -40 44 -28 V8 Q44 20 32 20 H-4 L-26 40 V20 H-32 Q-44 20 -44 8 Z',
      fill: '#FFFFFF',
    },
    { d: circlePath(-18, -10, 4.5), fill: ink },
    { d: circlePath(0, -10, 4.5), fill: ink },
    { d: circlePath(18, -10, 4.5), fill: ink },
  ],
  'circle-v1': [{ d: circlePath(0, 0, 40), fill: 'none', stroke: '#FFFFFF', strokeWidth: 8 }],
  'cloud-v1': [
    {
      d: 'M-28 26 a20 20 0 0 1 -4 -39 a26 26 0 0 1 50 -5 a22 22 0 0 1 10 44 Z',
      fill: '#EAF6FF',
    },
  ],
  'flower-v1': flowerParts(),
  'heart-v1': [
    {
      d: 'M0 40 C-50 8 -46 -36 -22 -36 C-9 -36 0 -26 0 -17 C0 -26 9 -36 22 -36 C46 -36 50 8 0 40 Z',
      fill: '#FF4D6D',
    },
  ],
  'smile-v1': [
    { d: circlePath(0, 0, 42), fill: '#FFD23F' },
    { d: circlePath(-15, -10, 5.5), fill: ink },
    { d: circlePath(15, -10, 5.5), fill: ink },
    { d: 'M-20 8 Q0 30 20 8', fill: 'none', stroke: ink, strokeWidth: 6 },
  ],
  'sparkle-v1': [
    {
      d: 'M0 -46 C6 -14 14 -6 46 0 C14 6 6 14 0 46 C-6 14 -14 6 -46 0 C-14 -6 -6 -14 0 -46 Z',
      fill: '#FFF3B0',
    },
  ],
  'square-v1': [
    { d: 'M-38 -38 H38 V38 H-38 Z', fill: 'none', stroke: '#FFFFFF', strokeWidth: 8 },
  ],
  'star-v1': [{ d: starPath(46, 20, 5), fill: '#FFC53D' }],
  'hand-arrow-v1': [
    hand('M-44 26 C-30 -8 -2 -22 34 -14'),
    hand('M18 -30 L36 -14 L16 2'),
  ],
  'hand-asterisk-v1': handAsterisk(),
  'hand-bang-v1': [
    hand('M-14 -40 C-15 -18 -13 2 -12 16'),
    hand('M-13 34 L-11 37'),
    hand('M14 -42 C12 -20 13 0 15 15'),
    hand('M15 33 L17 36'),
  ],
  'hand-check-v1': [hand('M-38 2 C-28 10 -20 20 -12 32 C2 4 20 -22 42 -40')],
  'hand-corner-v1': [
    hand('M-42 -14 L-42 -42 L-14 -41'),
    hand('M14 42 L42 41 L41 14'),
  ],
  'hand-cross-v1': [hand('M-34 -36 C-12 -12 10 10 36 36'), hand('M34 -38 C12 -14 -10 10 -36 34')],
  'hand-heart-v1': [
    hand('M2 40 C-30 18 -50 -6 -38 -28 C-28 -44 -6 -38 0 -20 C6 -40 30 -46 40 -28 C50 -8 30 18 4 38'),
  ],
  'hand-ring-v1': handRing(),
  'hand-scribble-v1': handScribble(),
  'hand-star-v1': handStar(),
  // Drawn in the placement's ink with the handwriting typeface, not as a path.
  'hand-text-v1': [],
  'hand-underline-v1': handUnderline(),
  'tape-v1': [
    {
      d: 'M-48 -14 L-44 -12 L-47 -7 L-43 -3 L-47 2 L-43 6 L-46 11 L-44 15 L44 13 L47 9 L43 5 L46 0 L43 -4 L47 -8 L44 -13 L47 -16 Z',
      fill: '#E9E5DA',
      opacity: 0.82,
    },
  ],
  // Colour emoji: filled art with a white die-cut edge like the older set.
  ...(Object.fromEntries(
    emojiStickerKeys.map((key) => [emojiGraphicKey(key), emojiStickerParts[key]]),
  ) as Record<ReturnType<typeof emojiGraphicKey>, readonly StickerGraphicPart[]>),
  // The app's own graphic set and the pixel badges: drawn as they are.
  ...plainParts(originalStickerKeys, originalGraphicKey, originalStickerParts),
  ...plainParts(pixelStickerKeys, pixelGraphicKey, pixelStickerParts),
  // Animated emoji are pictures, not paths (see stickerImageUrl).
  ...(Object.fromEntries(animatedStickerKeys.map((key) => [animatedGraphicKey(key), []])) as unknown as Record<
    ReturnType<typeof animatedGraphicKey>,
    readonly StickerGraphicPart[]
  >),
});

function plainParts<Key extends string, GraphicKey extends string>(
  keys: readonly Key[],
  graphicKey: (key: Key) => GraphicKey,
  parts: Readonly<Record<Key, readonly DesignPart[]>>,
) {
  return Object.fromEntries(
    keys.map((key) => [graphicKey(key), parts[key].map((part) => ({ ...part, plain: true }))]),
  ) as unknown as Record<GraphicKey, readonly StickerGraphicPart[]>;
}

// The picture of an animated Sticker, relative to the page; undefined for
// Stickers drawn from paths. still: one frame, for the tray.
export function stickerImageUrl(
  graphicKey: BundledStickerGraphicKey,
  still = false,
): string | undefined {
  const match = /^anim-(.+)-v1$/.exec(graphicKey);
  const key = match?.[1] as AnimatedStickerKey | undefined;
  if (!key || !(animatedStickerKeys as readonly string[]).includes(key)) return undefined;
  return still ? animatedStickerStillUrl(key) : animatedStickerUrl(key);
}

export const inkColorValues = Object.freeze({ black: '#111111', white: '#FFFFFF' });
const outlineColor = 'rgba(23, 23, 23, 0.55)';

export type StickerDrawPart = {
  d: string;
  fill: string;
  fillRule?: 'evenodd';
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
};

// Every path of a Sticker in paint order, edges first. White ink gets a dark
// edge so it shows on a light photo; black ink needs none.
export function resolveStickerParts(
  graphicKey: BundledStickerGraphicKey,
  ink: 'black' | 'white' = 'black',
): StickerDrawPart[] {
  const parts = stickerGraphics[graphicKey];
  const edges: StickerDrawPart[] = [];
  const art: StickerDrawPart[] = [];
  for (const part of parts) {
    if (part.plain) {
      art.push({
        d: part.d,
        fill: part.fill,
        ...(part.stroke ? { stroke: part.stroke, strokeWidth: part.strokeWidth } : {}),
      });
    } else if (part.inked) {
      if (ink === 'white') {
        edges.push({ d: part.d, fill: 'none', stroke: outlineColor, strokeWidth: (part.strokeWidth ?? 0) + 4 });
      }
      art.push({ d: part.d, fill: 'none', stroke: inkColorValues[ink], strokeWidth: part.strokeWidth });
    } else if (part.opacity !== undefined) {
      art.push({ d: part.d, fill: part.fill, opacity: part.opacity });
    } else {
      // The older set: a white paper edge for filled art, a dark edge for line art.
      edges.push({
        d: part.d,
        fill: 'none',
        stroke: part.fill === 'none' ? outlineColor : '#FFFFFF',
        strokeWidth: part.fill === 'none' ? (part.strokeWidth ?? 0) + 5 : 9,
      });
      art.push({
        d: part.d,
        fill: part.fill,
        ...(part.fillRule ? { fillRule: part.fillRule } : {}),
        stroke: part.stroke,
        strokeWidth: part.strokeWidth,
      });
    }
  }
  return [...edges, ...art];
}

// Japanese names read by screen readers and shown under the picker.
export const stickerDisplayNames: Readonly<Record<BundledStickerGraphicKey, string>> =
  Object.freeze({
    'arrow-v1': 'やじるし',
    'bolt-v1': 'いなずま',
    'bubble-v1': 'ふきだし',
    'circle-v1': 'まる',
    'cloud-v1': 'くも',
    'flower-v1': 'はな',
    'heart-v1': 'ハート',
    'smile-v1': 'にこにこ',
    'sparkle-v1': 'きらきら',
    'square-v1': 'しかく',
    'star-v1': 'ほし',
    'hand-arrow-v1': 'やじるし',
    'hand-asterisk-v1': 'アスタリスク',
    'hand-bang-v1': 'びっくり',
    'hand-check-v1': 'チェック',
    'hand-corner-v1': 'かっこ',
    'hand-cross-v1': 'ばつ',
    'hand-heart-v1': 'ハート',
    'hand-ring-v1': 'まる',
    'hand-scribble-v1': 'ぐるぐる',
    'hand-star-v1': 'ほし',
    'hand-text-v1': '手書きの文字',
    'hand-underline-v1': 'なみ線',
    'tape-v1': 'テープ',
    ...emojiDisplayNames(),
    ...namesFor(originalStickerKeys, originalGraphicKey, originalStickerNames),
    ...namesFor(pixelStickerKeys, pixelGraphicKey, pixelStickerNames),
    ...namesFor(animatedStickerKeys, animatedGraphicKey, animatedStickerNames),
  });

function namesFor<Key extends string, GraphicKey extends string>(
  keys: readonly Key[],
  graphicKey: (key: Key) => GraphicKey,
  names: Readonly<Record<Key, string>>,
) {
  return Object.fromEntries(keys.map((key) => [graphicKey(key), names[key]])) as unknown as Record<
    GraphicKey,
    string
  >;
}

function emojiDisplayNames() {
  const names: Record<EmojiStickerKey, string> = {
    collision: 'ドカーン',
    crying: '号泣',
    exploding: '頭ばくはつ',
    eyes: '目',
    fire: 'ほのお',
    'glowing-star': 'きらぼし',
    'heart-eyes': 'ハートの目',
    'holding-tears': 'うるうる',
    hundred: '100点',
    joy: 'うれし泣き',
    'party-popper': 'クラッカー',
    partying: 'パーティー',
    rainbow: 'にじ',
    'red-heart': '赤いハート',
    sparkles: 'キラキラ',
    'sparkling-heart': 'キラキラハート',
    sunglasses: 'サングラス',
    'thumbs-up': 'いいね',
  };
  return Object.fromEntries(
    emojiStickerKeys.map((key) => [emojiGraphicKey(key), names[key]]),
  ) as Record<ReturnType<typeof emojiGraphicKey>, string>;
}
