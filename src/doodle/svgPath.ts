import { validateDoodlePoints, type DoodlePoint } from './strokeSchema.ts';

export function pointsToSvgPath(
  points: readonly DoodlePoint[],
  width: number,
  height: number,
) {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    return '';
  }
  if (!validateDoodlePoints(points) || points.length === 0) return '';

  const pixelPoints = points.map(({ x, y }) => ({ x: x * width, y: y * height }));
  if (!pixelPoints.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))) return '';

  const [firstPoint, ...remainingPoints] = pixelPoints;
  if (!firstPoint) return '';
  const first = `${formatPathNumber(firstPoint.x)} ${formatPathNumber(firstPoint.y)}`;
  if (remainingPoints.length === 0) return `M ${first} L ${first}`;
  return `M ${first}${remainingPoints
    .map(({ x, y }) => ` L ${formatPathNumber(x)} ${formatPathNumber(y)}`)
    .join('')}`;
}

function formatPathNumber(value: number) {
  const rounded = Number(value.toFixed(4));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}
