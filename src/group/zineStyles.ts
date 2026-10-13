// Ready-made looks for a whole ZINE. A style lays out each Page from what the
// ZINE already has (title, date, the photo's caption, who took it) plus the
// Member's own headline for the Page. Nothing here touches React.

import {
  createPageDesign,
  estimateTextWidth,
  fullPageFrame,
  pageDesignLimits,
  type DesignColor,
  type DesignStyle,
  type PageDesign,
  type PageDesignFrame,
  type PageDesignText,
} from '../stickers/pageDesign.ts';

export const zineStyleNames: Record<DesignStyle, string> = {
  bold: 'ボールド',
  mono: 'モノクロ',
};

export type StylePageInput = {
  // Display name of the Member who posted the photo.
  author?: string;
  caption?: string;
  // Pages in the ZINE.
  count: number;
  // The photo's day, YYYY-MM-DD.
  date?: string;
  // The Member's own line for this Page; it is used before the caption.
  headline?: string;
  // 0 is the cover.
  index: number;
  title: string;
};

// A Page is 3:4, so a length measured in Page widths is this much of its height.
const heightPerWidth = 0.75;

function round(value: number) {
  return Math.round(value * 10000) / 10000;
}

function unit(value: number) {
  return round(Math.min(1, Math.max(0, value)));
}

function clean(text: string | undefined) {
  return (text ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
}

// The line at the wanted size, or smaller so that it fits; when even the
// smallest size is too wide the end is cut off.
function fit(text: string, maxWidth: number, size: number, minSize: number) {
  let line = [...text].slice(0, pageDesignLimits.textLength).join('');
  const fitted = Math.min(size, maxWidth / Math.max(0.01, estimateTextWidth(line)));
  if (fitted >= minSize) return { size: fitted, text: line };
  const characters = [...line];
  while (characters.length > 1 && estimateTextWidth(`${characters.join('')}…`) * minSize > maxWidth) {
    characters.pop();
  }
  line = `${characters.join('').trimEnd()}…`;
  return { size: minSize, text: line };
}

type LineOptions = {
  align?: PageDesignText['align'];
  band?: PageDesignText['band'];
  color: DesignColor;
  maxWidth: number;
  minSize?: number;
  rotation?: PageDesignText['rotation'];
  size: number;
  x: number;
  y: number;
};

function line(text: string | undefined, options: LineOptions): PageDesignText[] {
  const cleaned = clean(text);
  if (!cleaned) return [];
  const fitted = fit(cleaned, options.maxWidth, options.size, options.minSize ?? options.size * 0.55);
  return [
    {
      align: options.align ?? 'left',
      band: options.band ?? 'none',
      color: options.color,
      rotation: options.rotation ?? 0,
      size: round(Math.max(pageDesignLimits.minSize, fitted.size)),
      text: fitted.text,
      x: unit(options.x),
      y: unit(options.y),
    },
  ];
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function dotted(date: string | undefined) {
  return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.replace(/-/g, '.') : undefined;
}

function credit(author: string | undefined) {
  const name = clean(author);
  return name ? `PHOTO ${name}` : undefined;
}

function frame(x: number, y: number, width: number, height: number): PageDesignFrame {
  return { height, width, x, y };
}

// Heavy red, black and white type over the whole photo.
function boldPage(input: StylePageInput): Omit<PageDesign, 'headline' | 'style'> {
  const number = pad2(input.index + 1);
  const label = input.headline ?? input.caption;
  const base = { frame: fullPageFrame(), paper: 'black' as const, tone: 'color' as const };
  if (input.index === 0) {
    const title = fit(clean(input.title) || 'ZINE', 0.9, 0.3, 0.06);
    const titleBottom = 0.04 + title.size * heightPerWidth;
    return {
      ...base,
      texts: [
        ...line(input.title || 'ZINE', {
          color: 'red',
          maxWidth: 0.9,
          minSize: 0.06,
          size: 0.3,
          x: 0.05,
          y: 0.04 + (title.size * heightPerWidth) / 2,
        }),
        ...line(dotted(input.date), {
          band: 'black',
          color: 'white',
          maxWidth: 0.8,
          size: 0.042,
          x: 0.06,
          y: titleBottom + 0.045,
        }),
        ...line(input.headline, { color: 'white', maxWidth: 0.9, minSize: 0.05, size: 0.11, x: 0.05, y: 0.84 }),
        ...line(`${input.count} PAGES`, {
          band: 'red',
          color: 'white',
          maxWidth: 0.8,
          size: 0.042,
          x: 0.06,
          y: 0.95,
        }),
      ],
    };
  }
  switch ((input.index - 1) % 3) {
    case 0:
      return {
        ...base,
        texts: [
          ...line(label, { band: 'red', color: 'white', maxWidth: 0.82, minSize: 0.034, size: 0.062, x: 0.06, y: 0.07 }),
          ...line(credit(input.author), {
            align: 'center',
            color: 'white',
            maxWidth: 0.9,
            rotation: 90,
            size: 0.034,
            x: 0.955,
            y: 0.5,
          }),
          ...line(number, { color: 'white', maxWidth: 0.9, size: 0.36, x: 0.04, y: 1 - (0.36 * heightPerWidth) / 2 - 0.015 }),
        ],
      };
    case 1:
      return {
        ...base,
        texts: [
          ...line(number, {
            align: 'right',
            color: 'red',
            maxWidth: 0.9,
            size: 0.3,
            x: 0.96,
            y: 0.03 + (0.3 * heightPerWidth) / 2,
          }),
          ...line(credit(input.author), { color: 'white', maxWidth: 0.5, size: 0.034, x: 0.05, y: 0.05 }),
          ...line(label, { band: 'black', color: 'white', maxWidth: 0.82, minSize: 0.034, size: 0.062, x: 0.06, y: 0.93 }),
        ],
      };
    default:
      return {
        ...base,
        texts: [
          ...line(`${number}/${pad2(input.count)}`, {
            band: 'black',
            color: 'white',
            maxWidth: 0.5,
            size: 0.05,
            x: 0.06,
            y: 0.06,
          }),
          ...line(credit(input.author), {
            align: 'right',
            color: 'white',
            maxWidth: 0.45,
            size: 0.034,
            x: 0.95,
            y: 0.06,
          }),
          ...line(label || input.title, { color: 'white', maxWidth: 0.9, minSize: 0.05, size: 0.16, x: 0.05, y: 0.88 }),
        ],
      };
  }
}

// Black-and-white photos on white or black paper, with room around them.
function monoPage(input: StylePageInput): Omit<PageDesign, 'headline' | 'style'> {
  const number = pad2(input.index + 1);
  const label = input.headline ?? input.caption;
  const tone = 'mono' as const;
  if (input.index === 0) {
    return {
      frame: frame(0.14, 0.24, 0.72, 0.5),
      paper: 'black',
      texts: [
        ...line(input.title || 'ZINE', {
          align: 'center',
          color: 'white',
          maxWidth: 0.8,
          minSize: 0.05,
          size: 0.13,
          x: 0.5,
          y: 0.12,
        }),
        ...line(input.headline ?? dotted(input.date), {
          align: 'center',
          color: 'white',
          maxWidth: 0.8,
          size: 0.04,
          x: 0.5,
          y: 0.82,
        }),
        ...line(`${input.count} PAGES`, { align: 'center', color: 'white', maxWidth: 0.8, size: 0.032, x: 0.5, y: 0.88 }),
      ],
      tone,
    };
  }
  switch ((input.index - 1) % 4) {
    case 0:
      return {
        frame: frame(0.1, 0.07, 0.8, 0.66),
        ink: 'black',
        paper: 'white',
        texts: [
          ...line(label, { color: 'black', maxWidth: 0.8, minSize: 0.03, size: 0.045, x: 0.1, y: 0.79 }),
          ...line(credit(input.author), { color: 'black', maxWidth: 0.6, size: 0.03, x: 0.1, y: 0.85 }),
          ...line(number, { align: 'right', color: 'black', maxWidth: 0.3, size: 0.05, x: 0.9, y: 0.94 }),
        ],
        tone,
      };
    case 1:
      return {
        frame: fullPageFrame(),
        paper: 'black',
        texts: [
          ...line(label, { band: 'black', color: 'white', maxWidth: 0.82, minSize: 0.03, size: 0.045, x: 0.06, y: 0.06 }),
          ...line(number, { color: 'white', maxWidth: 0.3, size: 0.05, x: 0.05, y: 0.95 }),
        ],
        tone,
      };
    case 2:
      return {
        frame: frame(0.2, 0.12, 0.6, 0.6),
        paper: 'black',
        texts: [
          ...line(label, { align: 'center', color: 'white', maxWidth: 0.8, minSize: 0.03, size: 0.045, x: 0.5, y: 0.8 }),
          ...line(credit(input.author), { align: 'center', color: 'white', maxWidth: 0.8, size: 0.03, x: 0.5, y: 0.86 }),
          ...line(number, { align: 'center', color: 'white', maxWidth: 0.3, size: 0.04, x: 0.5, y: 0.95 }),
        ],
        tone,
      };
    default:
      return {
        frame: frame(0.3, 0, 0.4, 1),
        ink: 'black',
        paper: 'white',
        texts: [
          ...line(label, {
            align: 'center',
            color: 'black',
            maxWidth: 1,
            minSize: 0.03,
            rotation: -90,
            size: 0.05,
            x: 0.15,
            y: 0.5,
          }),
          ...line(credit(input.author), {
            align: 'center',
            color: 'black',
            maxWidth: 0.9,
            rotation: 90,
            size: 0.03,
            x: 0.85,
            y: 0.45,
          }),
          ...line(number, { align: 'center', color: 'black', maxWidth: 0.25, size: 0.05, x: 0.85, y: 0.94 }),
        ],
        tone,
      };
  }
}

// The design of one Page in the given style. Always valid.
export function buildPageDesign(style: DesignStyle, input: StylePageInput): PageDesign {
  const headline = (input.headline ?? '').replace(/\s+/g, ' ').trim().slice(0, pageDesignLimits.headlineLength);
  const page = { ...input, headline: headline || undefined };
  const made = createPageDesign({
    ...(style === 'bold' ? boldPage(page) : monoPage(page)),
    ...(headline ? { headline } : {}),
    style,
  });
  // The layouts above only produce valid designs; this keeps the type honest.
  if (!made) throw new Error('style produced an invalid design');
  return made;
}
