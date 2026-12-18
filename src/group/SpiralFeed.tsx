// Feed: the Group's GIFs on a spiral. The one in the middle is the hero; a
// flick glides with weight and always comes to rest on one GIF. Tapping the
// hero opens a tray of stickers to reply with. Drawn straight into the page
// (web), since every tile moves on every frame.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';

import {
  animatedStickerNames,
  animatedStickerStillUrl,
  animatedStickerUrl,
} from '../stickers/animatedStickers';
import type { AnimatedStickerKey } from '../stickers/animatedStickers';
import type { GroupMember } from './groupApiMapping';
import { layersOnPost } from './postLayers';
import { GifStickers } from './GifStickers';
import { gifTheme, shortWhen } from './gifTheme';
import { pictureSource, rememberPoster, requestPosters, usePosterVersion } from './gifPosters';
import { replyStickerKeys, replySummary } from './postStickers';
import { timeShadow } from './timeColors';
import {
  clampPosition,
  dragDistance,
  dragPosition,
  glideStep,
  restingIndex,
  spiral,
  tileLayout,
} from './spiralLayout';
import type { GifGroup } from './useGifGroup';
import type { PhotoUrls } from './groupUi';

// Posts kept on the page around the hero: the ones further out are faded
// almost to nothing and are left out, so a long Feed stays light.
const behind = 2;
const ahead = 11;

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function nameOf(members: readonly GroupMember[], memberId: string) {
  return members.find((member) => member.memberId === memberId)?.displayName ?? '';
}

export function SpiralFeed({
  active,
  data,
  groupName,
  homeSignal,
  onOpenCamera,
  urls,
}: {
  // Only the Feed on screen runs its animation.
  active: boolean;
  data: GifGroup;
  groupName: string;
  // Goes up by one each time the Feed tab is pressed: glide back to the newest.
  homeSignal: number;
  onOpenCamera: () => void;
  urls: PhotoUrls;
}) {
  const posts = useMemo(() => data.live.data?.posts ?? [], [data.live.data]);
  const members = data.live.data?.members ?? [];
  usePosterVersion();
  const count = posts.length;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const captionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const size = useRef({ height: 0, width: 0 });
  // Set when something on screen must be drawn again even at rest.
  const needsDraw = useRef(true);
  // The hero's soft shadow takes the colour of the time it was posted.
  const shadows = useRef<string[]>([]);
  useEffect(() => {
    shadows.current = posts.map((post) => timeShadow(post.createdAt));
    needsDraw.current = true;
  }, [posts]);
  // Scroll state, in posts. Kept outside React: it changes every frame.
  const motion = useRef({
    dragging: false,
    lastY: 0,
    lastTime: 0,
    moved: 0,
    position: 0,
    previous: 0,
    speed: 0,
    start: 0,
    startY: 0,
    target: undefined as number | undefined,
    velocity: 0,
  });
  const [current, setCurrent] = useState(0);
  const currentRef = useRef(0);
  // Which posts play their GIF (the others show a still).
  const [liveRange, setLiveRange] = useState<[number, number]>([0, spiral.live]);
  const [trayOpen, setTrayOpen] = useState(false);

  // A new post (or the first load) starts at the newest GIF.
  const newestId = posts[0]?.id;
  const [shownNewest, setShownNewest] = useState(newestId);
  if (shownNewest !== newestId) {
    setShownNewest(newestId);
    setCurrent(0);
    setTrayOpen(false);
    setLiveRange([0, spiral.live]);
  }
  useEffect(() => {
    const state = motion.current;
    state.position = 0;
    state.target = undefined;
    currentRef.current = 0;
  }, [newestId]);

  useEffect(() => {
    if (!active || count === 0) return undefined;
    let frame = 0;
    const still = reducedMotion();
    const tick = () => {
      const state = motion.current;
      state.previous = state.position;
      if (state.target !== undefined && !state.dragging) {
        state.position = still ? state.target : glideStep(state.position, state.target);
        if (state.position === state.target) state.target = undefined;
      }
      const delta = state.position - state.previous;
      state.speed += (Math.min(1, Math.abs(delta) * 6) - state.speed) * 0.15;
      if (delta === 0 && state.speed < 0.001 && !state.dragging && !needsDraw.current) {
        // At rest and nothing new: leave the page alone.
        frame = requestAnimationFrame(tick);
        return;
      }
      needsDraw.current = false;
      const { height, width } = size.current;
      const resting = !state.dragging && state.target === undefined;
      tileRefs.current.forEach((tile, index) => {
        if (!tile) return;
        const layout = tileLayout(index, state.position, width, height, state.speed, delta);
        tile.style.width = `${layout.size}px`;
        tile.style.transform = `translate(${layout.x}px, ${layout.y}px) rotate(${layout.tilt * 0.25}deg) skewY(${layout.tilt * 0.15}deg)`;
        tile.style.opacity = layout.opacity > 0.995 ? '' : String(layout.opacity);
        tile.style.visibility = layout.opacity <= 0.05 ? 'hidden' : '';
        tile.style.zIndex = String(layout.zIndex);
        const filter = `${layout.blur ? `blur(${layout.blur}px) ` : ''}${layout.dim ? `brightness(${1 - layout.dim})` : ''}`;
        if (tile.style.filter !== filter) tile.style.filter = filter;
        const shadow = layout.hero ? (shadows.current[index] ?? '') : '';
        if (tile.style.boxShadow !== shadow) tile.style.boxShadow = shadow;
        const caption = captionRefs.current[index];
        if (caption) {
          const shown = resting && Math.abs(index - state.position) < 0.04;
          caption.style.opacity = shown ? '1' : '0';
          // translate3d keeps the caption on its own layer (see styles.header).
          caption.style.transform = shown ? 'translate3d(0, 0, 0)' : 'translate3d(0, -6px, 0)';
        }
      });
      const nearest = Math.round(clampPosition(state.position, count));
      if (nearest !== currentRef.current) {
        currentRef.current = nearest;
        setCurrent(nearest);
        setTrayOpen(false);
        setLiveRange([nearest - 1, nearest + spiral.live]);
        try {
          navigator.vibrate?.(6);
        } catch {
          // No vibration on this phone.
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, count]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      size.current = { height: stage.clientHeight, width: stage.clientWidth };
      needsDraw.current = true;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [count]);

  const goTo = (index: number) => {
    motion.current.target = Math.round(clampPosition(index, count));
  };

  useEffect(() => {
    if (homeSignal === 0) return;
    const state = motion.current;
    state.dragging = false;
    state.velocity = 0;
    state.target = 0;
  }, [homeSignal]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = motion.current;
    state.dragging = true;
    state.moved = 0;
    state.startY = event.clientY;
    state.lastY = event.clientY;
    state.lastTime = performance.now();
    state.start = state.position;
    state.target = undefined;
    state.velocity = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = motion.current;
    if (!state.dragging) return;
    const { height, width } = size.current;
    const perPost = dragDistance(width, height);
    state.moved = Math.max(state.moved, Math.abs(event.clientY - state.startY));
    state.position = dragPosition(state.start, (event.clientY - state.startY) / perPost, count);
    const now = performance.now();
    state.velocity = (-(event.clientY - state.lastY) / perPost) * (16 / Math.max(1, now - state.lastTime));
    state.lastY = event.clientY;
    state.lastTime = now;
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = motion.current;
    if (!state.dragging) return;
    state.dragging = false;
    if (state.moved < 6) {
      // A tap: the hero opens the stickers, another GIF comes to the middle.
      const tile = document
        .elementsFromPoint(event.clientX, event.clientY)
        .find((node) => node instanceof HTMLElement && node.dataset.feedIndex !== undefined) as
        | HTMLElement
        | undefined;
      const index = tile ? Number(tile.dataset.feedIndex) : undefined;
      if (index === undefined) {
        setTrayOpen(false);
        goTo(state.position);
      } else if (index === currentRef.current) {
        setTrayOpen((open) => !open);
      } else {
        setTrayOpen(false);
        goTo(index);
      }
      return;
    }
    state.target = restingIndex(state.position, state.velocity, count);
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const state = motion.current;
    const base = state.target ?? state.position;
    const step = event.deltaY * (event.deltaMode ? 40 : 1) * 0.0011;
    let next = base + step;
    if (Math.abs(event.deltaY) >= 50 && Math.round(next) === Math.round(base)) {
      next = Math.round(base) + Math.sign(event.deltaY);
    }
    state.target = Math.round(clampPosition(next, count));
  };
  const wheelRef = useRef(onWheel);
  useEffect(() => {
    wheelRef.current = onWheel;
  });
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const handle = (event: WheelEvent) => wheelRef.current(event);
    stage.addEventListener('wheel', handle, { passive: false });
    return () => stage.removeEventListener('wheel', handle);
  }, [count]);

  const give = (key: AnimatedStickerKey) => {
    const post = posts[currentRef.current];
    if (!post) return;
    if (data.addSticker(post.id, key)) {
      try {
        navigator.vibrate?.(8);
      } catch {
        // No vibration on this phone.
      }
    }
  };

  const windowStart = Math.max(0, current - behind);
  const windowEnd = Math.min(count - 1, current + ahead);

  // Stills for the posts around the hero that do not play, nearest first.
  useEffect(() => {
    const wanted = [];
    for (let distance = 0; distance <= ahead; distance += 1) {
      for (const index of [current + distance, current - distance]) {
        if (index < windowStart || index > windowEnd || (distance === 0 && index !== current)) continue;
        if (index >= liveRange[0] && index <= liveRange[1]) continue;
        const post = posts[index];
        if (post) wanted.push({ objectPath: post.objectPath, url: urls[post.objectPath] });
      }
    }
    requestPosters(wanted);
  }, [current, liveRange, posts, urls, windowEnd, windowStart]);

  return (
    <div style={styles.root} data-testid="gif-feed">
      {data.live.status === 'loading' ? (
        <p style={styles.empty} data-testid="gif-feed-loading">
          読みこんでいます
        </p>
      ) : count === 0 ? (
        <div style={styles.emptyBox} data-testid="gif-feed-empty">
          <p style={styles.empty}>まだGIFがありません。</p>
          <button onClick={onOpenCamera} style={styles.emptyButton} type="button">
            Cameraで撮る
          </button>
        </div>
      ) : (
        <div
          aria-label="GIFのフィード。上下に動かします"
          data-testid="gif-feed-stage"
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowRight') goTo(currentRef.current + 1);
            if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') goTo(currentRef.current - 1);
            if (event.key === 'Enter') setTrayOpen((open) => !open);
          }}
          onPointerCancel={() => {
            motion.current.dragging = false;
            goTo(motion.current.position);
          }}
          onPointerDown={(event) => {
            if (trayOpen && !(event.target as HTMLElement).closest?.('[data-hero="true"]')) setTrayOpen(false);
            onPointerDown(event);
          }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          ref={stageRef}
          style={styles.stage}
          tabIndex={0}
        >
          {posts.slice(windowStart, windowEnd + 1).map((post, offset) => {
            const index = windowStart + offset;
            const playing = index >= liveRange[0] && index <= liveRange[1];
            const url = urls[post.objectPath];
            const source = pictureSource(post.objectPath, url, playing);
            const summary = replySummary(data.layers, post.id);
            const author = nameOf(members, post.authorId);
            return (
              <button
                aria-label={`${author}のGIF`}
                data-feed-index={index}
                data-hero={index === current ? 'true' : 'false'}
                data-testid={index === current ? 'gif-feed-hero' : undefined}
                key={post.id}
                ref={(node) => {
                  tileRefs.current[index] = node;
                  needsDraw.current = true;
                }}
                style={styles.tile}
                tabIndex={-1}
                type="button"
              >
                <div style={styles.picture}>
                  {source ? (
                    <img
                      alt=""
                      crossOrigin={source.startsWith('data:') ? undefined : 'anonymous'}
                      draggable={false}
                      onLoad={(event) => rememberPoster(post.objectPath, event.currentTarget)}
                      src={source}
                      style={styles.image}
                    />
                  ) : (
                    <div style={styles.image} />
                  )}
                  {Math.abs(index - current) < 8 ? (
                    <GifStickers layers={layersOnPost(data.layers, post.id)} />
                  ) : null}
                </div>
                <div
                  ref={(node) => {
                    captionRefs.current[index] = node;
                  }}
                  style={trayOpen ? { ...styles.caption, visibility: 'hidden' } : styles.caption}
                >
                  <b style={styles.captionName}>{author}</b>
                  <small style={styles.captionWhen}>{shortWhen(post.createdAt)}</small>
                  <span style={styles.reactions}>
                    {summary.keys.map((key) => (
                      <img alt="" key={key} src={animatedStickerUrl(key)} style={styles.reactionIcon} />
                    ))}
                    {summary.count > 0 ? <em style={styles.reactionCount}>{summary.count}</em> : null}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      <div
        aria-hidden={!trayOpen}
        data-testid="gif-feed-tray"
        onPointerDown={(event) => event.stopPropagation()}
        style={{
          ...styles.tray,
          opacity: trayOpen ? 1 : 0,
          pointerEvents: trayOpen ? 'auto' : 'none',
          transform: trayOpen ? 'none' : 'translateY(20px)',
        }}
      >
        <p style={styles.trayTitle}>ステッカーでリアクション</p>
        <div style={styles.trayGrid}>
          {replyStickerKeys.map((key) => (
            <button
              aria-label={`${animatedStickerNames[key]}を貼る`}
              data-testid={`gif-feed-sticker-${key}`}
              key={key}
              onClick={() => give(key)}
              style={styles.trayButton}
              tabIndex={trayOpen ? 0 : -1}
              type="button"
            >
              <img alt="" src={animatedStickerStillUrl(key)} style={styles.trayImage} />
            </button>
          ))}
        </div>
      </div>
      <div style={styles.header}>
        <b style={styles.brand}>7BAM</b>
        <span style={styles.groupName}>{groupName}</span>
      </div>
    </div>
  );
}

const styles = {
  brand: { fontWeight: 700, letterSpacing: '0.02em' },
  caption: {
    alignItems: 'center',
    display: 'flex',
    gap: 8,
    left: 0,
    opacity: 0,
    pointerEvents: 'none',
    position: 'absolute',
    right: 0,
    textAlign: 'left',
    textShadow: `0 0 4px ${gifTheme.background}, 0 0 8px ${gifTheme.background}, 0 0 14px ${gifTheme.background}`,
    top: 'calc(100% + 12px)',
    transition: 'opacity .3s, transform .3s',
    whiteSpace: 'nowrap',
  },
  captionName: { color: gifTheme.ink, fontSize: 15 },
  captionWhen: { color: gifTheme.muted, fontSize: 13 },
  empty: { color: gifTheme.muted, fontSize: 15, margin: 0, textAlign: 'center' },
  emptyBox: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    inset: 0,
    justifyContent: 'center',
    position: 'absolute',
  },
  emptyButton: {
    background: gifTheme.ink,
    border: 0,
    borderRadius: 99,
    color: gifTheme.paper,
    cursor: 'pointer',
    font: 'inherit',
    fontWeight: 600,
    minHeight: 46,
    padding: '0 22px',
  },
  groupName: { color: gifTheme.muted, fontSize: 14 },
  header: {
    alignItems: 'center',
    background: `linear-gradient(${gifTheme.background} 60%, transparent)`,
    color: gifTheme.ink,
    display: 'flex',
    justifyContent: 'space-between',
    left: 0,
    padding: 'calc(env(safe-area-inset-top, 0px) + 14px) 18px 12px',
    pointerEvents: 'none',
    position: 'absolute',
    right: 0,
    top: 0,
    // Its own layer, and drawn after the posts: iPhone Safari otherwise drew
    // the title into the layer of a blurred post, and blurred it too.
    transform: 'translateZ(0)',
    willChange: 'transform',
    zIndex: 30,
  },
  image: {
    aspectRatio: '3 / 4',
    background: '#d6d6d2',
    display: 'block',
    objectFit: 'cover',
    width: '100%',
  },
  picture: { position: 'relative' },
  reactionCount: { fontStyle: 'normal', marginLeft: 4 },
  reactionIcon: { height: 22, width: 22 },
  reactions: { alignItems: 'center', display: 'flex', fontSize: 13, gap: 1, marginLeft: 'auto' },
  root: {
    background: gifTheme.background,
    color: gifTheme.ink,
    fontFamily: gifTheme.font,
    height: '100%',
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
  stage: {
    cursor: 'grab',
    inset: 0,
    isolation: 'isolate',
    zIndex: 0,
    outline: 'none',
    overflow: 'hidden',
    position: 'absolute',
    touchAction: 'none',
    userSelect: 'none',
  },
  tile: {
    background: 'none',
    border: 0,
    cursor: 'pointer',
    left: 0,
    padding: 0,
    position: 'absolute',
    top: 0,
    transition: 'box-shadow .45s',
    visibility: 'hidden',
    width: 100,
    willChange: 'transform',
  },
  tray: {
    background: gifTheme.paper,
    borderRadius: 18,
    bottom: 'calc(max(env(safe-area-inset-bottom, 0px), 10px) + 58px)',
    boxShadow: '0 12px 30px -10px rgba(0,0,0,0.33)',
    left: 10,
    padding: '10px 12px 12px',
    position: 'absolute',
    right: 10,
    transition: 'transform .22s, opacity .18s',
    zIndex: 45,
  },
  trayButton: {
    aspectRatio: '1',
    background: 'none',
    border: 0,
    borderRadius: 10,
    cursor: 'pointer',
    display: 'grid',
    padding: 0,
    placeItems: 'center',
  },
  trayGrid: { display: 'grid', gap: 4, gridTemplateColumns: 'repeat(6, 1fr)' },
  trayImage: { width: '82%' },
  trayTitle: { color: gifTheme.muted, fontSize: 13, margin: '0 0 8px' },
} satisfies Record<string, CSSProperties>;
