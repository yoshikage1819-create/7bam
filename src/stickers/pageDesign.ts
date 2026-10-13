// The optional look of a Page: where the photo sits on the paper, whether it
// is shown in black and white, and a few lines of heavy type. Nothing here
// touches React or the browser, so it is shared by the on-screen canvas, the
// saved image and the tests.

export const designColors = Object.freeze({
  black: '#111111',
  red: '#E4002B',
  white: '#FFFFFF',
});
export type DesignColor = keyof typeof designColors;

export const designStyles = ['bold', 'mono'] as const;
export type DesignStyle = (typeof designStyles)[number];

export type PageDesignText = {
  // Which point of the line `x` names.
  align: 'center' | 'left' | 'right';
  // A filled strip behind the line.
  band: DesignColor | 'none';
  color: DesignColor;
  // Degrees, clockwise, around the point (x, y).
  rotation: -90 | 0 | 90;
  // Type size as a part of the Page width.
  size: number;
  text: string;
  // The point the line is set at (its vertical middle), as parts of the Page.
  x: number;
  y: number;
};

export type PageDesignFrame = { height: number; width: number; x: number; y: number };

export type PageDesign = {
  // Where the photo sits, as parts of the Page. The whole Page: 0, 0, 1, 1.
  frame: PageDesignFrame;
  // The Member's own line for this Page, kept when a style is applied again.
  headline?: string;
  // The pen of this Page: black ink without an outline, for white paper.
  // Left out, the pen is the usual white one.
  ink?: 'black';
  // What shows where the photo does not.
  paper: 'black' | 'white';
  style: DesignStyle;
  texts: readonly PageDesignText[];
  tone: 'color' | 'mono';
};

export const pageDesignLimits = Object.freeze({
  headlineLength: 40,
  maxSize: 0.6,
  minFrame: 0.15,
  minSize: 0.02,
  textLength: 60,
  texts: 12,
});

export const designFontFamily =
  "'Helvetica Neue', 'Arial Black', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', Arial, sans-serif";
export const designFontWeight = '900';

const fullFrame: PageDesignFrame = Object.freeze({ height: 1, width: 1, x: 0, y: 0 });

export function fullPageFrame(): PageDesignFrame {
  return fullFrame;
}

function isExactObject(
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  return (
    required.every((key) => keys.includes(key)) &&
    keys.every((key) => required.includes(key) || optional.includes(key))
  );
}

function isUnit(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isColor(value: unknown): value is DesignColor {
  return value === 'black' || value === 'red' || value === 'white';
}

export function validatePageDesignText(value: unknown): value is PageDesignText {
  if (!isExactObject(value, ['align', 'band', 'color', 'rotation', 'size', 'text', 'x', 'y'])) {
    return false;
  }
  return (
    (value.align === 'center' || value.align === 'left' || value.align === 'right') &&
    (value.band === 'none' || isColor(value.band)) &&
    isColor(value.color) &&
    (value.rotation === -90 || value.rotation === 0 || value.rotation === 90) &&
    typeof value.size === 'number' &&
    Number.isFinite(value.size) &&
    value.size >= pageDesignLimits.minSize &&
    value.size <= pageDesignLimits.maxSize &&
    typeof value.text === 'string' &&
    value.text.trim().length > 0 &&
    value.text.length <= pageDesignLimits.textLength &&
    isUnit(value.x) &&
    isUnit(value.y)
  );
}

function validateFrame(value: unknown): value is PageDesignFrame {
  if (!isExactObject(value, ['height', 'width', 'x', 'y'])) return false;
  const { height, width, x, y } = value;
  return (
    isUnit(x) &&
    isUnit(y) &&
    isUnit(width) &&
    isUnit(height) &&
    width >= pageDesignLimits.minFrame &&
    height >= pageDesignLimits.minFrame &&
    x + width <= 1.0001 &&
    y + height <= 1.0001
  );
}

export function validatePageDesign(value: unknown): value is PageDesign {
  if (!isExactObject(value, ['frame', 'paper', 'style', 'texts', 'tone'], ['headline', 'ink'])) {
    return false;
  }
  return (
    validateFrame(value.frame) &&
    (value.headline === undefined ||
      (typeof value.headline === 'string' &&
        value.headline.trim().length > 0 &&
        value.headline.length <= pageDesignLimits.headlineLength)) &&
    (value.ink === undefined || value.ink === 'black') &&
    (value.paper === 'black' || value.paper === 'white') &&
    designStyles.includes(value.style as DesignStyle) &&
    Array.isArray(value.texts) &&
    value.texts.length <= pageDesignLimits.texts &&
    value.texts.every(validatePageDesignText) &&
    (value.tone === 'color' || value.tone === 'mono')
  );
}

// A frozen copy with the keys in one order, or undefined when it is not valid.
export function createPageDesign(value: unknown): PageDesign | undefined {
  if (!validatePageDesign(value)) return undefined;
  const { frame, headline, ink, paper, style, texts, tone } = value;
  return Object.freeze({
    frame: Object.freeze({ height: frame.height, width: frame.width, x: frame.x, y: frame.y }),
    ...(headline === undefined ? {} : { headline }),
    ...(ink === undefined ? {} : { ink }),
    paper,
    style,
    texts: Object.freeze(
      texts.map((text) =>
        Object.freeze({
          align: text.align,
          band: text.band,
          color: text.color,
          rotation: text.rotation,
          size: text.size,
          text: text.text,
          x: text.x,
          y: text.y,
        }),
      ),
    ),
    tone,
  });
}

// How wide a line is, in type sizes. The line is always drawn to exactly
// this width, so every phone and the saved image set it the same way,
// whichever heavy typeface the phone has.
export function estimateTextWidth(text: string): number {
  let width = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (character === ' ' || character === '　') width += character === ' ' ? 0.3 : 1;
    else if (code >= 0x2e80) width += 1; // kana, kanji, full-width forms, emoji
    else if (/[A-Z0-9]/.test(character)) width += 0.66;
    else if (/[a-z]/.test(character)) width += 0.56;
    else width += 0.36; // punctuation
  }
  return width;
}

export type DesignTextBox = {
  // Offset of the baseline below the middle of the line.
  baselineOffset: number;
  band?: { height: number; width: number; x: number; y: number };
  fontSize: number;
  // Left end of the line, relative to the point it is set at.
  left: number;
  width: number;
};

// The line in output units, relative to the point (x, y) it is set at and
// before its rotation: the renderers move to the point, turn, and draw this.
export function measureDesignText(text: PageDesignText, pageWidth: number): DesignTextBox {
  const fontSize = text.size * pageWidth;
  const width = estimateTextWidth(text.text) * fontSize;
  const left = text.align === 'left' ? 0 : text.align === 'center' ? -width / 2 : -width;
  const padX = fontSize * 0.22;
  const bandHeight = fontSize * 1.32;
  return {
    baselineOffset: fontSize * 0.36,
    ...(text.band === 'none'
      ? {}
      : { band: { height: bandHeight, width: width + padX * 2, x: left - padX, y: -bandHeight / 2 } }),
    fontSize,
    left,
    width,
  };
}

// Luma of a pixel for the black-and-white tone, with a little more contrast.
export function monoValue(red: number, green: number, blue: number): number {
  const luma = 0.299 * red + 0.587 * green + 0.114 * blue;
  return Math.max(0, Math.min(255, Math.round((luma - 128) * 1.12 + 128)));
}

// The same tone as a CSS filter, for the on-screen photo.
export const monoCssFilter = 'grayscale(1) contrast(1.12)';
