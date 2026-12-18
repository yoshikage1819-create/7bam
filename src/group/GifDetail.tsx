// One GIF opened from the Group grid: who posted it and when, the stickers
// it got, and replying with stickers. The viewer's own stickers can be
// dragged into place while replying.

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';

import { Avatar } from '../ui/kit';
import {
  animatedStickerNames,
  animatedStickerStillUrl,
  animatedStickerUrl,
} from '../stickers/animatedStickers';
import type { GroupMember, GroupPost } from './groupApiMapping';
import { avatarUriOf } from './groupLogic';
import type { PhotoUrls } from './groupUi';
import { GifStickers } from './GifStickers';
import { gifTheme, shortWhen } from './gifTheme';
import { layersOnPost } from './postLayers';
import { replyStickerKeys, replySummary } from './postStickers';
import type { GifGroup } from './useGifGroup';

export function GifDetail({
  data,
  index,
  memberId,
  members,
  onClose,
  post,
  total,
  urls,
}: {
  data: GifGroup;
  index: number;
  memberId: string;
  members: readonly GroupMember[];
  onClose: () => void;
  post: GroupPost;
  total: number;
  urls: PhotoUrls;
}) {
  const [replying, setReplying] = useState(false);
  const artRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<string | undefined>(undefined);
  const backRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    backRef.current?.focus({ preventScroll: true });
  }, []);

  const author = members.find((member) => member.memberId === post.authorId);
  const summary = replySummary(data.layers, post.id);
  const layers = layersOnPost(data.layers, post.id);
  const own = data.layers.find((layer) => layer.postId === post.id && layer.memberId === memberId);
  const ownIds = new Set(own?.decoration.bundledStickerPlacements.map((placement) => placement.placementId));

  const relative = (event: ReactPointerEvent<HTMLElement>) => {
    const box = artRef.current?.getBoundingClientRect();
    if (!box) return undefined;
    return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
  };

  return (
    <div data-testid="gif-detail" role="dialog" aria-label="GIF" style={styles.page}>
      <div style={styles.top}>
        <button onClick={onClose} ref={backRef} style={styles.back} type="button" data-testid="gif-detail-back">
          ← もどる
        </button>
        <span style={styles.count}>
          {String(index + 1).padStart(2, '0')} / {total}
        </span>
      </div>
      <div style={styles.body}>
        <div
          onPointerMove={(event) => {
            const id = dragRef.current;
            const at = relative(event);
            if (id && at) data.moveSticker(post.id, id, at.x, at.y, false);
          }}
          onPointerUp={(event) => {
            const id = dragRef.current;
            dragRef.current = undefined;
            const at = relative(event);
            if (id && at) data.moveSticker(post.id, id, at.x, at.y, true);
          }}
          ref={artRef}
          style={styles.art}
        >
          {urls[post.objectPath] ? (
            <img alt={`${author?.displayName ?? ''}のGIF`} src={urls[post.objectPath]} style={styles.gif} />
          ) : null}
          <GifStickers
            layers={layers}
            onStickerPointerDown={
              replying
                ? (placementId, event) => {
                    if (!ownIds.has(placementId)) return;
                    dragRef.current = placementId;
                    artRef.current?.setPointerCapture(event.pointerId);
                  }
                : undefined
            }
          />
        </div>
        <div style={styles.who}>
          <Avatar
            name={author?.displayName ?? '?'}
            seed={post.authorId}
            size={34}
            uri={author ? avatarUriOf(author, urls) : undefined}
          />
          <div>
            <b style={styles.whoName}>{author?.displayName ?? ''}</b>
            <small style={styles.whoWhen}>{shortWhen(post.createdAt)}</small>
          </div>
        </div>
        <div style={styles.reactions}>
          {summary.count > 0 ? (
            <span style={styles.reactionPill}>
              {summary.keys[0] ? <img alt="" src={animatedStickerUrl(summary.keys[0])} style={styles.reactionIcon} /> : null}
              {summary.count}個のステッカー
            </span>
          ) : (
            <span style={styles.quiet}>まだリアクションはありません</span>
          )}
        </div>
        {replying ? (
          <div style={styles.tool}>
            <div style={styles.tray}>
              {replyStickerKeys.map((key) => (
                <button
                  aria-label={`${animatedStickerNames[key]}を貼る`}
                  data-testid={`gif-detail-sticker-${key}`}
                  key={key}
                  onClick={() => data.addSticker(post.id, key)}
                  style={styles.trayButton}
                  type="button"
                >
                  <img alt="" src={animatedStickerStillUrl(key)} style={styles.trayImage} />
                </button>
              ))}
            </div>
            <p style={styles.hint}>自分のステッカーは、ドラッグで動かせます。</p>
            <button onClick={() => setReplying(false)} style={styles.primary} type="button" data-testid="gif-detail-done">
              できた
            </button>
          </div>
        ) : (
          <button onClick={() => setReplying(true)} style={styles.primary} type="button" data-testid="gif-detail-reply">
            ステッカーで返す
          </button>
        )}
      </div>
    </div>
  );
}

const styles = {
  art: {
    aspectRatio: '3 / 4',
    margin: '0 auto',
    position: 'relative',
    touchAction: 'none',
    userSelect: 'none',
    width: 'min(100%, 46dvh)',
  },
  back: {
    background: 'none',
    border: 0,
    color: gifTheme.ink,
    cursor: 'pointer',
    font: 'inherit',
    fontWeight: 500,
    minHeight: 44,
    padding: '0 10px',
  },
  body: { flex: 1, overflowY: 'auto', padding: '6px 16px 24px' },
  count: { color: gifTheme.muted, fontSize: 13 },
  gif: { display: 'block', height: '100%', objectFit: 'cover', width: '100%' },
  hint: { color: gifTheme.muted, fontSize: 12, margin: '8px 0 12px' },
  page: {
    background: gifTheme.paper,
    color: gifTheme.ink,
    display: 'flex',
    flexDirection: 'column',
    fontFamily: gifTheme.font,
    inset: 0,
    paddingTop: 'env(safe-area-inset-top, 0px)',
    position: 'absolute',
    zIndex: 60,
  },
  primary: {
    background: gifTheme.ink,
    border: 0,
    borderRadius: 99,
    color: gifTheme.paper,
    cursor: 'pointer',
    font: 'inherit',
    fontWeight: 600,
    minHeight: 48,
    width: '100%',
  },
  quiet: { color: gifTheme.muted, fontSize: 13, padding: '6px 0' },
  reactionIcon: { height: 24, width: 24 },
  reactionPill: {
    alignItems: 'center',
    border: `1px solid ${gifTheme.line}`,
    borderRadius: 99,
    display: 'flex',
    fontSize: 13,
    gap: 4,
    padding: '2px 10px 2px 4px',
  },
  reactions: { display: 'flex', flexWrap: 'wrap', gap: 6, margin: '8px 0 16px' },
  tool: { display: 'grid', gap: 0 },
  top: {
    alignItems: 'center',
    display: 'flex',
    justifyContent: 'space-between',
    padding: '4px 16px 4px 6px',
  },
  tray: { display: 'grid', gap: 6, gridTemplateColumns: 'repeat(6, 1fr)', width: '100%' },
  trayButton: {
    aspectRatio: '1',
    background: gifTheme.background,
    border: 0,
    borderRadius: 10,
    cursor: 'pointer',
    display: 'grid',
    padding: 0,
    placeItems: 'center',
  },
  trayImage: { width: '78%' },
  who: { alignItems: 'center', display: 'flex', gap: 10, margin: '14px 0 6px' },
  whoName: { display: 'block', fontSize: 16 },
  whoWhen: { color: gifTheme.muted, display: 'block', fontSize: 13, lineHeight: 1.2 },
} satisfies Record<string, CSSProperties>;
