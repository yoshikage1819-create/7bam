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

// Same line, drawn as curves through the midpoints so a fast stroke does not
// show its corners. Presentation only: the stored points are not changed.
export function pointsToSmoothSvgPath(
  points: readonly DoodlePoint[],
  width: number,
  height: number,
) {
  if (points.length < 3) return pointsToSvgPath(points, width, height);
  if (!pointsToSvgPath(points, width, height)) return '';
  const pixels = points.map(({ x, y }) => ({ x: x * width, y: y * height }));
  const format = ({ x, y }: { x: number; y: number }) =>
    `${formatPathNumber(x)} ${formatPathNumber(y)}`;
  let path = `M ${format(pixels[0])}`;
  for (let index = 1; index < pixels.length - 1; index += 1) {
    const control = pixels[index];
    const following = pixels[index + 1];
    path += ` Q ${format(control)} ${format({
      x: (control.x + following.x) / 2,
      y: (control.y + following.y) / 2,
    })}`;
  }
  return `${path} L ${format(pixels[pixels.length - 1])}`;
}

function formatPathNumber(value: number) {
  const rounded = Number(value.toFixed(4));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}
