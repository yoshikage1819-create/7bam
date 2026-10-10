import type { BundledStickerGraphicKey } from './stickerSchema.ts';

// Fixed artwork for the bundled Sticker set, drawn in a 100 x 100 box
// centered on (0, 0). Colors belong to each Sticker; there is no palette.
export type StickerGraphicPart = {
  d: string;
  fill: string;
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
});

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
  });
