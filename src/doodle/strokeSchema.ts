export const doodleSchemaVersion = 1 as const;
export const doodleCoordinateSpace = 'page-normalized-top-left-v1' as const;
export const doodleFixedPenVersion = 'beta-fixed-pen-v1' as const;
export const doodleStyleToken = 'doodle-fixed-pen-v1' as const;

export type DoodlePoint = {
  order: number;
  x: number;
  y: number;
};

// The two inks of the pen. A stroke without one is drawn in the Page's own
// ink (black on a white-paper design, otherwise white).
export const inkColors = ['black', 'white'] as const;
export type InkColor = (typeof inkColors)[number];

export function isInkColor(value: unknown): value is InkColor {
  return value === 'black' || value === 'white';
}

// Pen colours and sizes. A stroke without a colour is drawn in its ink (the
// older black / white pen); without a size, at the pen's original width.
export const penColors = [
  'white',
  'black',
  'red',
  'orange',
  'yellow',
  'green',
  'sky',
  'blue',
  'purple',
  'pink',
] as const;
export type PenColor = (typeof penColors)[number];

export function isPenColor(value: unknown): value is PenColor {
  return typeof value === 'string' && (penColors as readonly string[]).includes(value);
}

export const penSizes = ['thin', 'medium', 'bold'] as const;
export type PenSize = (typeof penSizes)[number];

export function isPenSize(value: unknown): value is PenSize {
  return typeof value === 'string' && (penSizes as readonly string[]).includes(value);
}

export type DoodleStroke = {
  strokeId: string;
  createdOrder: number;
  ink?: InkColor;
  color?: PenColor;
  size?: PenSize;
  points: readonly DoodlePoint[];
};

export type PageDoodleLayer = {
  schemaVersion: typeof doodleSchemaVersion;
  coordinateSpace: typeof doodleCoordinateSpace;
  fixedPenVersion: typeof doodleFixedPenVersion;
  styleToken: typeof doodleStyleToken;
  strokes: readonly DoodleStroke[];
};

const localStrokeIdPattern = /^local-doodle-stroke-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const layerKeys = [
  'schemaVersion',
  'coordinateSpace',
  'fixedPenVersion',
  'styleToken',
  'strokes',
] as const;
const strokeKeys = ['strokeId', 'createdOrder', 'points'] as const;
const pointKeys = ['order', 'x', 'y'] as const;

export function createEmptyPageDoodleLayer(): PageDoodleLayer {
  return Object.freeze({
    schemaVersion: doodleSchemaVersion,
    coordinateSpace: doodleCoordinateSpace,
    fixedPenVersion: doodleFixedPenVersion,
    styleToken: doodleStyleToken,
    strokes: Object.freeze([]),
  });
}

export function createPageDoodleLayer(
  strokes: readonly DoodleStroke[],
): PageDoodleLayer | undefined {
  const immutableStrokes = strokes.map(toImmutableDoodleStroke);
  if (immutableStrokes.some((stroke) => stroke === undefined)) return undefined;
  const layer: PageDoodleLayer = Object.freeze({
    schemaVersion: doodleSchemaVersion,
    coordinateSpace: doodleCoordinateSpace,
    fixedPenVersion: doodleFixedPenVersion,
    styleToken: doodleStyleToken,
    strokes: Object.freeze(immutableStrokes as DoodleStroke[]),
  });
  return validatePageDoodleLayer(layer) ? layer : undefined;
}

export function toImmutableDoodleStroke(value: unknown): DoodleStroke | undefined {
  if (!validateDoodleStroke(value)) return undefined;
  if (
    Object.isFrozen(value) &&
    Object.isFrozen(value.points) &&
    value.points.every(Object.isFrozen)
  ) {
    return value;
  }
  return Object.freeze({
    createdOrder: value.createdOrder,
    ...(value.ink === undefined ? {} : { ink: value.ink }),
    ...(value.color === undefined ? {} : { color: value.color }),
    ...(value.size === undefined ? {} : { size: value.size }),
    points: Object.freeze(
      value.points.map((point) => Object.freeze({ ...point })),
    ),
    strokeId: value.strokeId,
  });
}

export function createLocalDoodleStrokeId(
  sessionId: string,
  sequence: number,
) {
  const normalizedSessionId = sessionId.toLowerCase();
  if (!/^[a-z0-9]+$/.test(normalizedSessionId) || !Number.isSafeInteger(sequence) || sequence < 0) {
    return undefined;
  }
  return `local-doodle-stroke-${normalizedSessionId}-${sequence}`;
}

export function validatePageDoodleLayer(
  value: unknown,
): value is PageDoodleLayer {
  if (!hasExactKeys(value, layerKeys)) return false;
  if (value.schemaVersion !== doodleSchemaVersion) return false;
  if (value.coordinateSpace !== doodleCoordinateSpace) return false;
  if (value.fixedPenVersion !== doodleFixedPenVersion) return false;
  if (value.styleToken !== doodleStyleToken) return false;
  if (!Array.isArray(value.strokes)) return false;

  const strokeIds = new Set<string>();
  for (const stroke of value.strokes) {
    if (!validateDoodleStroke(stroke) || strokeIds.has(stroke.strokeId)) {
      return false;
    }
    strokeIds.add(stroke.strokeId);
  }
  return true;
}

const optionalStrokeChecks = {
  color: isPenColor,
  ink: isInkColor,
  size: isPenSize,
} as const;

export function validateDoodleStroke(value: unknown): value is DoodleStroke {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  const present = (Object.keys(optionalStrokeChecks) as (keyof typeof optionalStrokeChecks)[])
    .filter((key) => record[key] !== undefined);
  if (!hasExactKeys(value, [...strokeKeys, ...present])) return false;
  if (!present.every((key) => optionalStrokeChecks[key](record[key]))) return false;
  if (typeof value.strokeId !== 'string' || !localStrokeIdPattern.test(value.strokeId)) return false;
  if (
    typeof value.createdOrder !== 'number' ||
    !Number.isSafeInteger(value.createdOrder) ||
    value.createdOrder < 0
  ) return false;
  return validateDoodlePoints(value.points);
}

export function validateDoodlePoints(value: unknown): value is readonly DoodlePoint[] {
  if (!Array.isArray(value)) return false;
  return value.every((point, index) => validateDoodlePoint(point, index));
}

export function normalizePagePoint({
  height,
  locationX,
  locationY,
  order,
  width,
}: {
  height: number;
  locationX: number;
  locationY: number;
  order: number;
  width: number;
}): DoodlePoint | undefined {
  if (![height, locationX, locationY, width].every(Number.isFinite)) return undefined;
  if (width <= 0 || height <= 0) return undefined;
  if (locationX < 0 || locationX > width || locationY < 0 || locationY > height) return undefined;
  if (!Number.isSafeInteger(order) || order < 0) return undefined;

  return { order, x: locationX / width, y: locationY / height };
}

function validateDoodlePoint(value: unknown, expectedOrder: number): value is DoodlePoint {
  if (!hasExactKeys(value, pointKeys)) return false;
  return (
    value.order === expectedOrder &&
    Number.isSafeInteger(value.order) &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    value.x >= 0 &&
    value.x <= 1 &&
    typeof value.y === 'number' &&
    Number.isFinite(value.y) &&
    value.y >= 0 &&
    value.y <= 1
  );
}

function hasExactKeys<const Keys extends readonly string[]>(
  value: unknown,
  expectedKeys: Keys,
): value is Record<Keys[number], unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const actualKeys = Object.keys(value).sort();
  const sortedExpectedKeys = [...expectedKeys].sort();
  return (
    actualKeys.length === sortedExpectedKeys.length &&
    actualKeys.every((key, index) => key === sortedExpectedKeys[index])
  );
}
