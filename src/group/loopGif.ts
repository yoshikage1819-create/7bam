// The ES module build: one file that both the app bundler and Node load.
import { applyPalette, GIFEncoder, quantize } from 'gifenc/dist/gifenc.esm.js';

// A loop GIF made from a short burst of camera frames: the frames play
// forward and then back again (a boomerang), so the end meets the start and
// the loop has no jump. Sizes keep a post well under the 3 MB limit.
export const loopGifSettings = Object.freeze({
  frameCount: 8,
  // Time between two captured frames, and between two shown frames.
  frameIntervalMs: 110,
  height: 400,
  width: 300,
});

// The order frames are shown in: 0 1 2 ... n-1 n-2 ... 1, then it repeats.
export function boomerangOrder(count: number): number[] {
  if (!Number.isSafeInteger(count) || count <= 0) return [];
  const forward = Array.from({ length: count }, (_, index) => index);
  return [...forward, ...forward.slice(1, -1).reverse()];
}

export type GifFrame = { data: Uint8ClampedArray; height: number; width: number };

// Encodes the frames into one looping GIF, as a data URI. Each frame gets its
// own 256 colour palette, so colours stay true as the picture moves.
export function encodeLoopGif(frames: readonly GifFrame[], delayMs = loopGifSettings.frameIntervalMs) {
  if (frames.length === 0) return undefined;
  const { height, width } = frames[0];
  if (frames.some((frame) => frame.width !== width || frame.height !== height)) return undefined;
  const indexed = frames.map((frame) => {
    const palette = quantize(frame.data, 256);
    return { index: applyPalette(frame.data, palette), palette };
  });
  const gif = GIFEncoder();
  for (const position of boomerangOrder(frames.length)) {
    const { index, palette } = indexed[position];
    gif.writeFrame(index, width, height, { delay: delayMs, palette, repeat: 0 });
  }
  gif.finish();
  return bytesToDataUri(gif.bytes(), 'image/gif');
}

function bytesToDataUri(bytes: Uint8Array, type: string) {
  let binary = '';
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return `data:${type};base64,${btoa(binary)}`;
}
