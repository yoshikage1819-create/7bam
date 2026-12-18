// The parts of gifenc (MIT, https://github.com/mattdesl/gifenc) that the app uses.
declare module 'gifenc/dist/gifenc.esm.js' {
  export type Palette = number[][];
  export type Encoder = {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: { delay?: number; palette?: Palette; repeat?: number; transparent?: boolean },
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  };
  export function GIFEncoder(): Encoder;
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number): Palette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette): Uint8Array;
}
