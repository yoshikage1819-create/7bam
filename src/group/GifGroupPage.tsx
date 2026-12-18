// Group: the Group's name and photo, its Members and an invite, then
// everyone's GIFs laid out plainly on a grid with a weekday coloured date
// card where the day changes. Only GIFs on screen play.

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { cropSquareJpeg, isPhotoSourceAvailable, pickPhoto } from '../demo/photoSource';
import { Avatar } from '../ui/kit';
import type { GroupApi } from './groupApi';
import { avatarUriOf, buildInviteUrl, errorMessage } from './groupLogic';
import type { PhotoUrls } from './groupUi';
import { errorCodeOf } from './groupUi';
import { GifDetail } from './GifDetail';
import { gridItemsOf } from './gifGrid';
import { pictureSource, rememberPoster, usePosterVersion } from './gifPosters';
import { gifTheme } from './gifTheme';
import type { GifGroup } from './useGifGroup';

function inviteBase() {
  if (typeof window === 'undefined' || !window.location?.origin) return undefined;
  return { origin: window.location.origin, pathname: window.location.pathname };
}

export function GifGroupPage({
  api,
  data,
  groupId,
  groupName,
  memberId,
  onOpenProfile,
  onOpenSwitcher,
  urls,
}: {
  api: GroupApi;
  data: GifGroup;
  groupId: string;
  groupName: string;
  memberId: string;
  onOpenProfile: () => void;
  onOpenSwitcher: () => void;
  urls: PhotoUrls;
}) {
  usePosterVersion();
  const loaded = data.live.data;
  const posts = loaded?.posts ?? [];
  const members = loaded?.members ?? [];
  const [opened, setOpened] = useState<string | undefined>();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [iconBusy, setIconBusy] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();
  // GIF cells on screen play; the rest show a still.
  const [onScreen, setOnScreen] = useState<ReadonlySet<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    const root = scrollRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        setOnScreen((value) => {
          const next = new Set(value);
          for (const entry of entries) {
            const id = (entry.target as HTMLElement).dataset.postId;
            if (!id) continue;
            if (entry.isIntersecting) next.add(id);
            else next.delete(id);
          }
          return next;
        });
      },
      { root, rootMargin: '60px' },
    );
    for (const cell of cellRefs.current.values()) observer.observe(cell);
    return () => observer.disconnect();
  }, [posts.length]);

  const changeIcon = () => {
    if (iconBusy || !isPhotoSourceAvailable()) return;
    setIconBusy(true);
    setNotice(undefined);
    pickPhoto()
      .then(async (picked) => {
        if (!picked) return undefined;
        const squared = await cropSquareJpeg(picked);
        if (!squared) throw new Error('could not crop the photo');
        return api.setGroupIcon(groupId, squared);
      })
      .then(
        (path) => {
          setIconBusy(false);
          if (path) void data.live.reload();
        },
        (error: unknown) => {
          setIconBusy(false);
          setNotice(errorMessage(errorCodeOf(error), 'group-icon'));
        },
      );
  };

  const openedIndex = posts.findIndex((post) => post.id === opened);
  const iconUrl = loaded?.iconPath ? urls[loaded.iconPath] : undefined;

  return (
    <div style={styles.root} data-testid="gif-group">
      <div ref={scrollRef} style={styles.scroll}>
        <div style={styles.head}>
          <button
            aria-label="グループの写真を変える"
            disabled={iconBusy}
            onClick={changeIcon}
            style={styles.photoButton}
            type="button"
            data-testid="gif-group-photo"
          >
            {iconUrl ? (
              <img alt="グループの写真" src={iconUrl} style={styles.photo} />
            ) : (
              <span style={{ ...styles.photo, ...styles.photoEmpty }}>{groupName.slice(0, 1)}</span>
            )}
          </button>
          <button
            aria-label={`グループをきりかえる。いまは${groupName}`}
            onClick={onOpenSwitcher}
            style={styles.nameButton}
            type="button"
            data-testid="group-switch-open"
          >
            <b style={styles.name}>{groupName}</b>
            <span aria-hidden style={styles.chevron}>
              ⌄
            </span>
          </button>
        </div>
        {notice ? <p style={styles.notice}>{notice}</p> : null}

        <div style={styles.members} data-testid="gif-group-members">
          {members.map((member) => {
            const me = member.memberId === memberId;
            const content = (
              <>
                <Avatar name={member.displayName} seed={member.memberId} size={46} uri={avatarUriOf(member, urls)} />
                <span style={styles.memberName}>{me ? 'あなた' : member.displayName}</span>
              </>
            );
            return me ? (
              <button
                aria-label="プロフィール（名前とアイコン）"
                key={member.memberId}
                onClick={onOpenProfile}
                style={styles.member}
                type="button"
                data-testid="group-open-profile"
              >
                {content}
              </button>
            ) : (
              <div key={member.memberId} style={styles.member}>
                {content}
              </div>
            );
          })}
          <button
            aria-label="友だちを招待"
            onClick={() => setInviteOpen(true)}
            style={styles.member}
            type="button"
            data-testid="gif-group-invite"
          >
            <span style={styles.add}>＋</span>
            <span style={styles.memberName}>招待</span>
          </button>
        </div>

        <div style={styles.grid}>
          {data.live.status === 'loading' ? (
            <p style={styles.empty}>読みこんでいます</p>
          ) : posts.length === 0 ? (
            <p style={styles.empty}>まだGIFがありません。Cameraから最初の1本を撮りましょう。</p>
          ) : (
            gridItemsOf(posts).map((item) =>
              item.kind === 'date' ? (
                <div key={item.key} style={styles.cell} data-testid="gif-group-date">
                  <div style={{ ...styles.dateCard, background: item.card.background, color: item.card.text }}>
                    <b style={styles.dateDay}>{item.card.day}</b>
                    <span style={styles.dateWeekday}>{item.card.weekday}</span>
                    <small style={styles.dateYear}>{item.card.year}</small>
                  </div>
                </div>
              ) : (
                <button
                  aria-label="GIFをひらく"
                  data-post-id={item.post.id}
                  key={item.key}
                  onClick={() => setOpened(item.post.id)}
                  ref={(node) => {
                    if (node) cellRefs.current.set(item.post.id, node);
                    else cellRefs.current.delete(item.post.id);
                  }}
                  style={{ ...styles.cell, ...styles.cellButton }}
                  type="button"
                  data-testid="gif-group-cell"
                >
                  {urls[item.post.objectPath] ? (
                    <img
                      alt=""
                      crossOrigin={urls[item.post.objectPath].startsWith('data:') ? undefined : 'anonymous'}
                      loading="lazy"
                      onLoad={(event) => rememberPoster(item.post.objectPath, event.currentTarget)}
                      src={pictureSource(item.post.objectPath, urls[item.post.objectPath], onScreen.has(item.post.id))}
                      style={styles.cellImage}
                    />
                  ) : (
                    <span style={{ ...styles.cellImage, background: '#d8d8d4' }} />
                  )}
                </button>
              ),
            )
          )}
        </div>
      </div>

      {inviteOpen ? (
        <InviteSheet api={api} groupId={groupId} groupName={groupName} onClose={() => setInviteOpen(false)} />
      ) : null}

      {opened && openedIndex >= 0 ? (
        <GifDetail
          data={data}
          index={openedIndex}
          memberId={memberId}
          members={members}
          onClose={() => setOpened(undefined)}
          post={posts[openedIndex]}
          total={posts.length}
          urls={urls}
        />
      ) : null}
    </div>
  );
}

function InviteSheet({
  api,
  groupId,
  groupName,
  onClose,
}: {
  api: GroupApi;
  groupId: string;
  groupName: string;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const base = inviteBase();
    if (!base) return undefined;
    let cancelled = false;
    api.createInvite(groupId).then(
      (token) => {
        if (!cancelled) setUrl(buildInviteUrl(base.origin, base.pathname, token));
      },
      (error: unknown) => {
        if (!cancelled) setMessage(errorMessage(errorCodeOf(error), 'invite'));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, groupId]);

  const copy = () => {
    if (!url) return;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard) {
      setMessage('コピーできませんでした。リンクを長押ししてコピーしてください。');
      return;
    }
    clipboard.writeText(url).then(
      () => setCopied(true),
      () => setMessage('コピーできませんでした。リンクを長押ししてコピーしてください。'),
    );
  };

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={styles.sheetBack}
      data-testid="gif-group-invite-sheet"
    >
      <div role="dialog" aria-label="友だちを招待" style={styles.sheet}>
        <b style={styles.sheetTitle}>友だちを招待</b>
        <p style={styles.sheetText}>このリンクを送ると、{groupName}に参加できます。</p>
        <code style={styles.sheetLink} data-testid="gif-group-invite-url">
          {url ?? (message ? '' : 'リンクを作っています')}
        </code>
        {message ? <p style={styles.notice}>{message}</p> : null}
        <div style={styles.sheetButtons}>
          <button disabled={!url} onClick={copy} style={styles.sheetPrimary} type="button">
            {copied ? 'コピーしました' : 'リンクをコピー'}
          </button>
          <button onClick={onClose} style={styles.sheetSecondary} type="button">
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  add: {
    alignItems: 'center',
    border: '1px dashed rgba(0,0,0,0.4)',
    borderRadius: '50%',
    boxSizing: 'border-box',
    color: 'rgba(0,0,0,0.56)',
    display: 'flex',
    fontSize: 20,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  cell: { alignItems: 'center', aspectRatio: '1 / 1.05', display: 'flex', justifyContent: 'center' },
  cellButton: { background: 'none', border: 0, cursor: 'pointer', padding: 0 },
  cellImage: { aspectRatio: '3 / 4', display: 'block', objectFit: 'cover', width: '72%' },
  chevron: { color: gifTheme.muted, fontSize: 16, marginLeft: 4 },
  dateCard: {
    aspectRatio: '3 / 4',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    padding: '10px 10px 9px',
    textAlign: 'left',
    width: '72%',
  },
  dateDay: { fontSize: 22, fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.05 },
  dateWeekday: { fontSize: 12, marginTop: 4, opacity: 0.8 },
  dateYear: { fontSize: 11, marginTop: 'auto', opacity: 0.8 },
  empty: { color: gifTheme.muted, gridColumn: '1 / -1', padding: '40px 0', textAlign: 'center' },
  grid: { columnGap: 8, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', rowGap: 20 },
  head: { alignItems: 'center', display: 'flex', gap: 12, margin: '0 2px 18px' },
  member: {
    alignItems: 'center',
    background: 'none',
    border: 0,
    color: gifTheme.ink,
    cursor: 'pointer',
    display: 'grid',
    flex: 'none',
    font: 'inherit',
    gap: 5,
    justifyItems: 'center',
    padding: 0,
  },
  memberName: { fontSize: 12 },
  members: { display: 'flex', gap: 14, margin: '0 2px 30px', overflowX: 'auto', scrollbarWidth: 'none' },
  name: { fontSize: 18 },
  nameButton: {
    alignItems: 'center',
    background: 'none',
    border: 0,
    color: gifTheme.ink,
    cursor: 'pointer',
    display: 'flex',
    font: 'inherit',
    minHeight: 44,
    padding: 0,
  },
  notice: { color: '#b3261e', fontSize: 13, margin: '0 2px 12px' },
  photo: { borderRadius: 12, display: 'block', height: 52, objectFit: 'cover', width: 52 },
  photoButton: { background: 'none', border: 0, cursor: 'pointer', padding: 0 },
  photoEmpty: {
    alignItems: 'center',
    background: gifTheme.ink,
    color: gifTheme.paper,
    display: 'flex',
    fontSize: 20,
    fontWeight: 700,
    justifyContent: 'center',
  },
  root: {
    background: gifTheme.background,
    color: gifTheme.ink,
    fontFamily: gifTheme.font,
    height: '100%',
    position: 'relative',
    width: '100%',
  },
  scroll: {
    boxSizing: 'border-box',
    height: '100%',
    overflowY: 'auto',
    padding: 'calc(env(safe-area-inset-top, 0px) + 22px) 14px 110px',
  },
  sheet: {
    background: gifTheme.paper,
    borderRadius: '20px 20px 0 0',
    boxSizing: 'border-box',
    padding: '20px 18px calc(max(env(safe-area-inset-bottom, 0px), 12px) + 16px)',
    width: '100%',
  },
  sheetBack: {
    alignItems: 'flex-end',
    background: 'rgba(0,0,0,0.25)',
    display: 'flex',
    inset: 0,
    position: 'absolute',
    zIndex: 70,
  },
  sheetButtons: { display: 'grid', gap: 8, gridTemplateColumns: '1fr 1fr', marginTop: 14 },
  sheetLink: {
    background: gifTheme.background,
    borderRadius: 10,
    display: 'block',
    font: '500 14px ui-monospace, monospace',
    minHeight: 20,
    overflowWrap: 'anywhere',
    padding: 12,
    userSelect: 'all',
  },
  sheetPrimary: {
    background: gifTheme.ink,
    border: `1px solid ${gifTheme.ink}`,
    borderRadius: 99,
    color: gifTheme.paper,
    cursor: 'pointer',
    font: 'inherit',
    fontWeight: 600,
    minHeight: 46,
  },
  sheetSecondary: {
    background: 'none',
    border: `1px solid ${gifTheme.ink}`,
    borderRadius: 99,
    color: gifTheme.ink,
    cursor: 'pointer',
    font: 'inherit',
    fontWeight: 600,
    minHeight: 46,
  },
  sheetText: { color: gifTheme.muted, fontSize: 14, margin: '6px 0 14px' },
  sheetTitle: { fontSize: 17 },
} satisfies Record<string, CSSProperties>;
