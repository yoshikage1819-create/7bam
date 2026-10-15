// Handwritten words placed on a Page like a Sticker. The typeface is served
// with the app (public/fonts, SIL Open Font License): Architects Daughter for
// Latin letters and Yomogi for kana and common kanji. A character outside both
// falls back to the phone's own rounded or plain typeface.

export const handFontFamily = "ZineHand, 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif";

// Type size at scale 1, as a part of the Page width.
const baseSize = 0.075;

// How wide the words are, in type sizes. Only used to size the selection
// box and the touch area, so an estimate is enough.
export function estimateHandTextWidth(text: string): number {
  let width = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (character === ' ') width += 0.28;
    else if (code >= 0x2e80) width += 1;
    else if (/[A-Z]/.test(character)) width += 0.62;
    else if (/[a-z0-9]/.test(character)) width += 0.5;
    else width += 0.3;
  }
  return Math.max(0.5, width);
}

export type HandTextBox = {
  // From the middle of the line down to its baseline.
  baselineOffset: number;
  fontSize: number;
  height: number;
  width: number;
};

// The line in output units for a Page `pageWidth` wide, centred on the
// placement point before its rotation.
export function measureHandText(text: string, scale: number, pageWidth: number): HandTextBox {
  const fontSize = baseSize * scale * pageWidth;
  return {
    baselineOffset: fontSize * 0.35,
    fontSize,
    height: fontSize * 1.3,
    width: estimateHandTextWidth(text) * fontSize,
  };
}
