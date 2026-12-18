// Replying to a GIF with stickers. A sticker goes on the viewer's own layer
// of that post (see postLayers.ts), so each Member's stickers stay theirs.

import {
  animatedStickerKeys,
  animatedStickerUrl,
  type AnimatedStickerKey,
} from '../stickers/animatedStickers.ts';
import {
  createLocalBundledStickerPlacementId,
  createPageDecorationSnapshot,
  findBundledStickerDefinition,
  normalizeRotationDegrees,
  type BundledStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema.ts';
import { layersOnPost } from './postLayers.ts';
import type { PostLayer } from './groupApiMapping.ts';

// The twelve stickers offered as replies, in tray order.
export const replyStickerKeys: readonly AnimatedStickerKey[] = Object.freeze([
  'clap',
  'collision',
  'exploding',
  'eyes',
  'fire',
  'ghost',
  'glowing-star',
  'heart-eyes',
  'hearts-face',
  'holding-tears',
  'hundred',
  'joy',
]);

export const replyStickerId = (key: AnimatedStickerKey) => `bundled-anim-${key}-v1`;

// A sticker is about a quarter of the GIF's width.
export const replyStickerScale = 1.15;
// The most stickers one Member keeps on one post (the Server allows 60).
export const maxStickersPerLayer = 60;

const animatedKeyOf = (stickerId: string): AnimatedStickerKey | undefined => {
  const match = /^bundled-anim-(.+)-v1$/.exec(stickerId);
  const key = match?.[1];
  return key && (animatedStickerKeys as readonly string[]).includes(key)
    ? (key as AnimatedStickerKey)
    : undefined;
};

// The picture of a sticker placed on a post, when it is one of the moving
// ones; undefined for drawn stickers and words.
export function stickerPictureUrl(stickerId: string) {
  const key = animatedKeyOf(stickerId);
  return key ? animatedStickerUrl(key) : undefined;
}

// Adds one sticker somewhere in the middle part of the GIF, slightly turned.
// Returns undefined when the layer is full or the sticker is unknown.
export function addReplySticker(
  own: PageDecorationSnapshot,
  stickerId: string,
  placementScope: string,
  random: () => number = Math.random,
): PageDecorationSnapshot | undefined {
  if (!findBundledStickerDefinition(stickerId)) return undefined;
  const placements = own.bundledStickerPlacements;
  if (placements.length >= maxStickersPerLayer) return undefined;
  const placementId = createLocalBundledStickerPlacementId(placementScope, placements.length);
  if (!placementId) return undefined;
  const rotation = normalizeRotationDegrees(Math.round(random() * 30 - 15)) ?? 0;
  const placement: BundledStickerPlacement = {
    placementId,
    rotationDegrees: rotation,
    scale: replyStickerScale,
    stickerId,
    x: round(0.2 + random() * 0.6),
    y: round(0.2 + random() * 0.6),
    zOrder: placements.length,
  };
  return createPageDecorationSnapshot({
    ...own,
    bundledStickerPlacements: [...placements, placement],
  });
}

// Moves one of the viewer's own stickers (dragged in the detail view).
export function moveReplySticker(
  own: PageDecorationSnapshot,
  placementId: string,
  x: number,
  y: number,
): PageDecorationSnapshot | undefined {
  return createPageDecorationSnapshot({
    ...own,
    bundledStickerPlacements: own.bundledStickerPlacements.map((placement) =>
      placement.placementId === placementId
        ? { ...placement, x: round(clamp01(x)), y: round(clamp01(y)) }
        : placement,
    ),
  });
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const round = (value: number) => Math.round(value * 1000) / 1000;

export type ReplySummary = {
  // Up to three kinds, the most recent first.
  keys: AnimatedStickerKey[];
  count: number;
};

// What the caption under a GIF shows: which stickers it got and how many.
export function replySummary(layers: readonly PostLayer[], postId: string): ReplySummary {
  const placements = layersOnPost(layers, postId).flatMap((layer) => layer.bundledStickerPlacements);
  const keys: AnimatedStickerKey[] = [];
  for (const placement of [...placements].reverse()) {
    const key = animatedKeyOf(placement.stickerId);
    if (key && !keys.includes(key)) keys.push(key);
    if (keys.length === 3) break;
  }
  return { count: placements.length, keys };
}

// The viewer's own layer on a post and its revision (0 when there is none).
export function ownLayerOf(layers: readonly PostLayer[], postId: string, memberId: string) {
  const found = layers.find((layer) => layer.postId === postId && layer.memberId === memberId);
  return found
    ? { decoration: found.decoration, revision: found.revision }
    : { decoration: undefined, revision: 0 };
}
