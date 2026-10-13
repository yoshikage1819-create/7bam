import {
  createEmptyPageDoodleLayer,
  validatePageDoodleLayer,
  type PageDoodleLayer,
} from '../doodle/strokeSchema.ts';
import { createPageDesign, validatePageDesign, type PageDesign } from './pageDesign.ts';

export const bundledStickerSourceKind = 'bundled-provisional-v1' as const;

export const bundledStickerGraphicKeys = [
  'circle-v1',
  'square-v1',
  'heart-v1',
  'star-v1',
  'sparkle-v1',
  'smile-v1',
  'flower-v1',
  'bolt-v1',
  'arrow-v1',
  'bubble-v1',
  'cloud-v1',
] as const;
export type BundledStickerGraphicKey = (typeof bundledStickerGraphicKeys)[number];

export type BundledStickerDefinition = {
  graphicKey: BundledStickerGraphicKey;
  label: string;
  sourceKind: typeof bundledStickerSourceKind;
  stickerId: string;
};

export type BundledStickerPlacement = {
  placementId: string;
  rotationDegrees: number;
  scale: number;
  stickerId: string;
  x: number;
  y: number;
  zOrder: number;
};

export type PageDecorationSnapshot = {
  bundledStickerPlacements: readonly BundledStickerPlacement[];
  // The look of the Page (paper, tone, type). Left out when the Page has none,
  // so a Page without one is stored exactly as before.
  design?: PageDesign;
  doodleLayer: PageDoodleLayer;
};

export const provisionalStickerPlacement = Object.freeze({
  initialScale: 1,
  initialX: 0.5,
  initialY: 0.5,
  maxScale: 2,
  minScale: 0.25,
  moveStep: 0.05,
  rotationStepDegrees: 15,
  scaleStep: 0.1,
});

export const bundledStickerCatalog = Object.freeze([
  Object.freeze({
    graphicKey: 'circle-v1' as const,
    label: 'Circle fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-circle-v1',
  }),
  Object.freeze({
    graphicKey: 'square-v1' as const,
    label: 'Square fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-square-v1',
  }),
  Object.freeze({
    graphicKey: 'heart-v1' as const,
    label: 'Heart fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-heart-v1',
  }),
  Object.freeze({
    graphicKey: 'star-v1' as const,
    label: 'Star fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-star-v1',
  }),
  Object.freeze({
    graphicKey: 'sparkle-v1' as const,
    label: 'Sparkle fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-sparkle-v1',
  }),
  Object.freeze({
    graphicKey: 'smile-v1' as const,
    label: 'Smile fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-smile-v1',
  }),
  Object.freeze({
    graphicKey: 'flower-v1' as const,
    label: 'Flower fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-flower-v1',
  }),
  Object.freeze({
    graphicKey: 'bolt-v1' as const,
    label: 'Bolt fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-bolt-v1',
  }),
  Object.freeze({
    graphicKey: 'arrow-v1' as const,
    label: 'Arrow fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-arrow-v1',
  }),
  Object.freeze({
    graphicKey: 'bubble-v1' as const,
    label: 'Bubble fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-bubble-v1',
  }),
  Object.freeze({
    graphicKey: 'cloud-v1' as const,
    label: 'Cloud fixture',
    sourceKind: bundledStickerSourceKind,
    stickerId: 'bundled-provisional-cloud-v1',
  }),
] satisfies readonly BundledStickerDefinition[]);

const localIdPattern = /^local-bundled-sticker-placement-[a-z0-9-]+$/;

export function createLocalBundledStickerPlacementId(scope: string, sequence: number) {
  const normalizedScope = scope.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return normalizedScope && Number.isSafeInteger(sequence) && sequence >= 0
    ? `local-bundled-sticker-placement-${normalizedScope}-${sequence}`
    : undefined;
}

export function createBundledStickerPlacement(value: BundledStickerPlacement) {
  return validateBundledStickerPlacement(value) ? Object.freeze({ ...value }) : undefined;
}

export function createPageDecorationSnapshot({
  bundledStickerPlacements = [],
  design,
  doodleLayer = createEmptyPageDoodleLayer(),
}: Partial<PageDecorationSnapshot> = {}): PageDecorationSnapshot | undefined {
  if (!validatePageDoodleLayer(doodleLayer) || !validateBundledStickerPlacements(bundledStickerPlacements)) {
    return undefined;
  }
  const canonicalDesign = design === undefined ? undefined : createPageDesign(design);
  if (design !== undefined && !canonicalDesign) return undefined;
  const canonicalPlacements = hasCanonicalZOrder(bundledStickerPlacements)
    ? bundledStickerPlacements
    : normalizeBundledStickerZOrder(bundledStickerPlacements);
  if (!canonicalPlacements) return undefined;
  return Object.freeze({
    bundledStickerPlacements: Object.freeze(canonicalPlacements.map((placement) =>
      Object.isFrozen(placement) ? placement : Object.freeze({ ...placement }),
    )),
    ...(canonicalDesign ? { design: canonicalDesign } : {}),
    doodleLayer,
  });
}

export function createEmptyPageDecorationSnapshot() {
  return createPageDecorationSnapshot();
}

export function findBundledStickerDefinition(stickerId: string) {
  return bundledStickerCatalog.find((definition) => definition.stickerId === stickerId);
}

export function normalizeRotationDegrees(value: number) {
  if (!Number.isFinite(value)) return undefined;
  const normalized = ((value % 360) + 360) % 360;
  return Object.is(normalized, -0) ? 0 : normalized;
}

export function normalizeBundledStickerZOrder(
  placements: readonly BundledStickerPlacement[],
) {
  if (!validateBundledStickerPlacements(placements)) return undefined;
  return placements
    .slice()
    .sort((left, right) => left.zOrder - right.zOrder || left.placementId.localeCompare(right.placementId))
    .map((placement, zOrder) => Object.freeze({ ...placement, zOrder }));
}

export function validateBundledStickerCatalog(value: unknown): value is readonly BundledStickerDefinition[] {
  return Array.isArray(value) && value.length > 0 && value.every(validateBundledStickerDefinition) &&
    new Set(value.map((definition) => definition.stickerId)).size === value.length;
}

export function validateBundledStickerDefinition(value: unknown): value is BundledStickerDefinition {
  if (!isExactObject(value, ['graphicKey', 'label', 'sourceKind', 'stickerId'])) return false;
  return typeof value.stickerId === 'string' && value.stickerId.length > 0 &&
    typeof value.label === 'string' && value.label.length > 0 &&
    value.sourceKind === bundledStickerSourceKind &&
    typeof value.graphicKey === 'string' && bundledStickerGraphicKeys.includes(value.graphicKey as BundledStickerGraphicKey);
}

export function validateBundledStickerPlacement(value: unknown): value is BundledStickerPlacement {
  if (!isExactObject(value, ['placementId', 'rotationDegrees', 'scale', 'stickerId', 'x', 'y', 'zOrder'])) return false;
  return typeof value.placementId === 'string' && localIdPattern.test(value.placementId) &&
    typeof value.stickerId === 'string' && Boolean(findBundledStickerDefinition(value.stickerId)) &&
    isNormalizedCoordinate(value.x) && isNormalizedCoordinate(value.y) &&
    typeof value.scale === 'number' && Number.isFinite(value.scale) && value.scale > 0 &&
    typeof value.rotationDegrees === 'number' && Number.isFinite(value.rotationDegrees) && value.rotationDegrees >= 0 && value.rotationDegrees < 360 &&
    typeof value.zOrder === 'number' && Number.isSafeInteger(value.zOrder) && value.zOrder >= 0;
}

export function validateBundledStickerPlacements(value: unknown): value is readonly BundledStickerPlacement[] {
  return Array.isArray(value) && value.every(validateBundledStickerPlacement) &&
    new Set(value.map((placement) => placement.placementId)).size === value.length;
}

export function validatePageDecorationSnapshot(value: unknown): value is PageDecorationSnapshot {
  const withDesign =
    typeof value === 'object' && value !== null && (value as { design?: unknown }).design !== undefined;
  return isExactObject(
    value,
    withDesign
      ? ['bundledStickerPlacements', 'design', 'doodleLayer']
      : ['bundledStickerPlacements', 'doodleLayer'],
  ) &&
    (!withDesign || validatePageDesign(value.design)) &&
    validatePageDoodleLayer(value.doodleLayer) &&
    validateBundledStickerPlacements(value.bundledStickerPlacements);
}

function isNormalizedCoordinate(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function hasCanonicalZOrder(placements: readonly BundledStickerPlacement[]) {
  return placements.every((placement, index) => placement.zOrder === index);
}

function isExactObject(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && Object.keys(value).every((key) => keys.includes(key));
}
