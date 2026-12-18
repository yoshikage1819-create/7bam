import {
  createEmptyPageDoodleLayer,
  isInkColor,
  validatePageDoodleLayer,
  type InkColor,
  type PageDoodleLayer,
} from '../doodle/strokeSchema.ts';
import { animatedStickerKeys, type AnimatedStickerKey } from './animatedStickers.ts';
import {
  originalStickerKeys,
  pixelStickerKeys,
  type OriginalStickerKey,
  type PixelStickerKey,
} from './designParts.ts';
import { emojiStickerKeys, type EmojiStickerKey } from './emojiParts.ts';
import { createPageDesign, validatePageDesign, type PageDesign } from './pageDesign.ts';

export const bundledStickerSourceKind = 'bundled-provisional-v1' as const;

// Colour emoji Stickers (Microsoft Fluent Emoji, MIT).
export type EmojiStickerGraphicKey = `emoji-${EmojiStickerKey}-v1`;
export function emojiGraphicKey(key: EmojiStickerKey): EmojiStickerGraphicKey {
  return `emoji-${key}-v1`;
}
// The app's own graphic set, pixel badges, and animated emoji.
export type OriginalStickerGraphicKey = `orig-${OriginalStickerKey}-v1`;
export type PixelStickerGraphicKey = `pixel-${PixelStickerKey}-v1`;
export type AnimatedStickerGraphicKey = `anim-${AnimatedStickerKey}-v1`;
export function originalGraphicKey(key: OriginalStickerKey): OriginalStickerGraphicKey {
  return `orig-${key}-v1`;
}
export function pixelGraphicKey(key: PixelStickerKey): PixelStickerGraphicKey {
  return `pixel-${key}-v1`;
}
export function animatedGraphicKey(key: AnimatedStickerKey): AnimatedStickerGraphicKey {
  return `anim-${key}-v1`;
}

const drawnStickerGraphicKeys = [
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
  // Hand-drawn marks, drawn in the placement's ink.
  'hand-arrow-v1',
  'hand-ring-v1',
  'hand-underline-v1',
  'hand-cross-v1',
  'hand-scribble-v1',
  'hand-star-v1',
  'hand-heart-v1',
  'hand-bang-v1',
  'hand-check-v1',
  'hand-asterisk-v1',
  'hand-corner-v1',
  'tape-v1',
  // Handwritten words: the placement carries the text.
  'hand-text-v1',
] as const;
export type BundledStickerGraphicKey =
  | (typeof drawnStickerGraphicKeys)[number]
  | EmojiStickerGraphicKey
  | OriginalStickerGraphicKey
  | PixelStickerGraphicKey
  | AnimatedStickerGraphicKey;
export const bundledStickerGraphicKeys: readonly BundledStickerGraphicKey[] = Object.freeze([
  ...drawnStickerGraphicKeys,
  ...emojiStickerKeys.map(emojiGraphicKey),
  ...originalStickerKeys.map(originalGraphicKey),
  ...pixelStickerKeys.map(pixelGraphicKey),
  ...animatedStickerKeys.map(animatedGraphicKey),
]);

export type BundledStickerDefinition = {
  graphicKey: BundledStickerGraphicKey;
  label: string;
  sourceKind: typeof bundledStickerSourceKind;
  stickerId: string;
};

export type BundledStickerPlacement = {
  // Hand-drawn marks and words only; left out, they are drawn in black.
  ink?: InkColor;
  placementId: string;
  rotationDegrees: number;
  scale: number;
  stickerId: string;
  // The handwritten words, for the hand-text Sticker only.
  text?: string;
  x: number;
  y: number;
  zOrder: number;
};

export const handTextStickerId = 'bundled-hand-text-v1';
export const handTextMaxLength = 40;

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
  ...(
    [
      ['hand-arrow-v1', 'Hand arrow'],
      ['hand-ring-v1', 'Hand ring'],
      ['hand-underline-v1', 'Hand underline'],
      ['hand-cross-v1', 'Hand cross'],
      ['hand-scribble-v1', 'Hand scribble'],
      ['hand-star-v1', 'Hand star'],
      ['hand-heart-v1', 'Hand heart'],
      ['hand-bang-v1', 'Hand exclamation'],
      ['hand-check-v1', 'Hand check'],
      ['hand-asterisk-v1', 'Hand asterisk'],
      ['hand-corner-v1', 'Hand corner'],
      ['tape-v1', 'Tape'],
      ['hand-text-v1', 'Handwritten words'],
    ] as const
  ).map(([graphicKey, label]) =>
    Object.freeze({
      graphicKey,
      label,
      sourceKind: bundledStickerSourceKind,
      stickerId: `bundled-${graphicKey}`,
    }),
  ),
  ...(
    [
      ...emojiStickerKeys.map(emojiGraphicKey),
      ...originalStickerKeys.map(originalGraphicKey),
      ...pixelStickerKeys.map(pixelGraphicKey),
      ...animatedStickerKeys.map(animatedGraphicKey),
    ] as const
  ).map((graphicKey) =>
    Object.freeze({
      graphicKey,
      label: graphicKey,
      sourceKind: bundledStickerSourceKind,
      stickerId: `bundled-${graphicKey}`,
    }),
  ),
] satisfies readonly BundledStickerDefinition[]);

// What the Editor offers, in tabs. The older colourful set stays in the
// catalog so Pages that use it still draw, but is no longer offered.
const trayIdsWhere = (test: (graphicKey: BundledStickerGraphicKey) => boolean) =>
  Object.freeze(
    bundledStickerCatalog
      .filter((definition) => test(definition.graphicKey) && definition.stickerId !== handTextStickerId)
      .map((definition) => definition.stickerId),
  );

export type StickerTrayGroup = { id: string; label: string; stickerIds: readonly string[] };

export const stickerTrayGroups: readonly StickerTrayGroup[] = Object.freeze([
  { id: 'anim', label: '動く', stickerIds: trayIdsWhere((key) => key.startsWith('anim-')) },
  { id: 'orig', label: 'グラフィック', stickerIds: trayIdsWhere((key) => key.startsWith('orig-')) },
  { id: 'pixel', label: 'ドット', stickerIds: trayIdsWhere((key) => key.startsWith('pixel-')) },
  { id: 'emoji', label: '絵文字', stickerIds: trayIdsWhere((key) => key.startsWith('emoji-')) },
  {
    id: 'hand',
    label: '手書き',
    stickerIds: trayIdsWhere((key) => key.startsWith('hand-') || key === 'tape-v1'),
  },
]);

export const stickerTrayIds: readonly string[] = Object.freeze(
  stickerTrayGroups.flatMap((group) => group.stickerIds),
);

// Inked Stickers are the hand-drawn ones and the words; tape and the older
// set have their own colours.
export function isInkedSticker(stickerId: string) {
  const key = findBundledStickerDefinition(stickerId)?.graphicKey;
  return key !== undefined && key.startsWith('hand-');
}

export function cleanHandText(value: string) {
  return [...value.replace(/\s+/g, ' ').trim()].slice(0, handTextMaxLength).join('');
}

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
  const keys = ['placementId', 'rotationDegrees', 'scale', 'stickerId', 'x', 'y', 'zOrder'];
  const record = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  if (record.ink !== undefined) keys.push('ink');
  if (record.text !== undefined) keys.push('text');
  if (!isExactObject(value, keys)) return false;
  const isText = value.stickerId === handTextStickerId;
  if (value.ink !== undefined && (!isInkColor(value.ink) || typeof value.stickerId !== 'string' || !isInkedSticker(value.stickerId))) return false;
  if (isText !== (value.text !== undefined)) return false;
  if (isText && (typeof value.text !== 'string' || value.text !== cleanHandText(value.text) || value.text.length === 0)) return false;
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
