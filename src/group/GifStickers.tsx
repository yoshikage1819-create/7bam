// Everyone's stickers over a GIF, in a box the GIF fills (3:4). Moving
// stickers are pictures; drawn ones use the same art as the sticker tray.
// Words and doodles from the earlier photo version are not shown here.

import type { CSSProperties, PointerEvent } from 'react';

import { StickerPreview } from '../demo/DemoPageCanvas';
import { findBundledStickerDefinition, handTextStickerId } from '../stickers/stickerSchema';
import type { PageDecorationSnapshot } from '../stickers/stickerSchema';
import { stickerPictureUrl } from './postStickers';

// A sticker at scale 1 is 22% of the GIF's width (as on Pages).
const widthShare = 22;

// Each sticker pops in when it appears (as when it was just given).
export function GifStickers({
  layers,
  onStickerPointerDown,
}: {
  layers: readonly PageDecorationSnapshot[];
  // Lets the detail view drag the viewer's own stickers.
  onStickerPointerDown?: (placementId: string, event: PointerEvent<HTMLElement>) => void;
}) {
  return (
    <div style={{ inset: 0, pointerEvents: 'none', position: 'absolute' }}>
      {layers.flatMap((layer) =>
        layer.bundledStickerPlacements.map((placement) => {
          if (placement.stickerId === handTextStickerId) return null;
          const definition = findBundledStickerDefinition(placement.stickerId);
          if (!definition) return null;
          const picture = stickerPictureUrl(placement.stickerId);
          const style: CSSProperties = {
            animation: 'gif-sticker-pop 0.35s cubic-bezier(.3,1.7,.5,1)',
            left: `${placement.x * 100}%`,
            pointerEvents: onStickerPointerDown ? 'auto' : 'none',
            position: 'absolute',
            top: `${placement.y * 100}%`,
            touchAction: 'none',
            transform: `translate(-50%, -50%) rotate(${placement.rotationDegrees}deg)`,
            width: `${widthShare * placement.scale}%`,
          };
          const down = onStickerPointerDown
            ? (event: PointerEvent<HTMLElement>) => onStickerPointerDown(placement.placementId, event)
            : undefined;
          return picture ? (
            <img
              alt=""
              draggable={false}
              key={placement.placementId}
              onPointerDown={down}
              src={picture}
              style={{ ...style, aspectRatio: '1', display: 'block' }}
            />
          ) : (
            <div key={placement.placementId} onPointerDown={down} style={{ ...style, aspectRatio: '1' }}>
              <StickerPreview graphicKey={definition.graphicKey} ink={placement.ink} size="100%" />
            </div>
          );
        }),
      )}
    </div>
  );
}
