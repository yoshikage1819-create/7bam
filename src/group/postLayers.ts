// Which layers of doodles and Stickers go over a post's photo, and in what
// order: oldest at the bottom. An emptied layer is kept on the Server but
// draws nothing, so it is left out everywhere.

import type { PageDecorationSnapshot } from '../stickers/stickerSchema';
import type { PostLayer } from './groupApiMapping';

export function isEmptyLayer(decoration: PageDecorationSnapshot) {
  return (
    decoration.bundledStickerPlacements.length === 0 && decoration.doodleLayer.strokes.length === 0
  );
}

function sorted(layers: readonly PostLayer[]) {
  return layers
    .slice()
    .sort(
      (left, right) =>
        left.createdAt.localeCompare(right.createdAt) || left.memberId.localeCompare(right.memberId),
    );
}

// Everyone's layers on one post, to draw over the photo.
export function layersOnPost(layers: readonly PostLayer[], postId: string): PageDecorationSnapshot[] {
  return sorted(layers)
    .filter((layer) => layer.postId === postId && !isEmptyLayer(layer.decoration))
    .map((layer) => layer.decoration);
}

// The other Members' layers, drawn under one's own while editing it.
export function layersUnder(
  layers: readonly PostLayer[],
  postId: string,
  memberId: string,
): PageDecorationSnapshot[] {
  return layersOnPost(
    layers.filter((layer) => layer.memberId !== memberId),
    postId,
  );
}

// Whether the viewer has drawn on this post (and so edits rather than starts).
export function hasOwnLayer(layers: readonly PostLayer[], postId: string, memberId: string) {
  return layers.some(
    (layer) =>
      layer.postId === postId && layer.memberId === memberId && !isEmptyLayer(layer.decoration),
  );
}
