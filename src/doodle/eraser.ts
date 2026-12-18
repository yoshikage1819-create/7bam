import type { DoodlePoint, DoodleStroke } from './strokeSchema.ts';

// The eraser removes whole lines: any line the eraser passes over goes, as
// one Undo step. Distances are in Page units (a Page 390 x 520 units).
const pageWidth = 390;
const pageHeight = 520;
export const eraserRadius = 14;

type Unit = { x: number; y: number };

function toUnits(point: { x: number; y: number }): Unit {
  return { x: point.x * pageWidth, y: point.y * pageHeight };
}

function distanceToSegment(point: Unit, start: Unit, end: Unit) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

// Ids of the lines touched by the eraser moving from `from` to `to`. `reach`
// gives each line's own half width, so a fat line is easier to hit.
export function strokesHitByEraser(
  strokes: readonly DoodleStroke[],
  from: DoodlePoint | undefined,
  to: DoodlePoint,
  reach: (stroke: DoodleStroke) => number = () => 0,
): string[] {
  const end = toUnits(to);
  const start = from ? toUnits(from) : end;
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const steps = Math.max(1, Math.ceil(length / (eraserRadius / 2)));
  const samples: Unit[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    samples.push({ x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t });
  }
  const hit: string[] = [];
  for (const stroke of strokes) {
    const limit = eraserRadius + reach(stroke);
    const units = stroke.points.map(toUnits);
    const touched = samples.some((sample) =>
      units.length === 1
        ? Math.hypot(sample.x - units[0].x, sample.y - units[0].y) <= limit
        : units.some(
            (point, index) =>
              index > 0 && distanceToSegment(sample, units[index - 1], point) <= limit,
          ),
    );
    if (touched) hit.push(stroke.strokeId);
  }
  return hit;
}
