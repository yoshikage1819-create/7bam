import type { DoodlePoint } from './strokeSchema.ts';

const minimumStep = 0.004;
const roundTo = 10_000;

function round(value: number) {
  return Math.round(value * roundTo) / roundTo;
}

// Makes a finished stroke small enough to store and send: coordinates keep
// four decimals (finer than a screen pixel on a Page) and points that barely
// moved are dropped. The first and last points always stay.
export function compactStrokePoints(points: readonly DoodlePoint[]): DoodlePoint[] {
  const kept: { x: number; y: number }[] = [];
  points.forEach((point, index) => {
    const next = { x: round(point.x), y: round(point.y) };
    const last = kept[kept.length - 1];
    const isEnd = index === points.length - 1;
    if (
      last &&
      !isEnd &&
      Math.abs(next.x - last.x) < minimumStep &&
      Math.abs(next.y - last.y) < minimumStep
    ) {
      return;
    }
    kept.push(next);
  });
  return kept.map((point, order) => ({ order, x: point.x, y: point.y }));
}
