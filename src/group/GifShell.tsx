// The three tabs of 7bam: Camera, Feed and Group. The app opens on the Feed.
// The Camera is mounted only while its tab is open, so leaving it switches
// the camera off.

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { GifCamera } from './GifCamera';
import { GifGroupPage } from './GifGroupPage';
import { gifTheme } from './gifTheme';
import type { GroupScreenContext } from './GroupScreens';
import { SpiralFeed } from './SpiralFeed';
import { useGifGroup } from './useGifGroup';

export type GifTab = 'camera' | 'feed' | 'group';

const tabs: readonly { id: GifTab; label: string }[] = [
  { id: 'camera', label: 'Camera' },
  { id: 'feed', label: 'Feed' },
  { id: 'group', label: 'Group' },
];

export function GifShell({
  context,
  groupName,
  onOpenProfile,
  onOpenSwitcher,
  onTabChange,
  tab,
}: {
  context: GroupScreenContext;
  groupName: string;
  onOpenProfile: () => void;
  onOpenSwitcher: () => void;
  onTabChange: (tab: GifTab) => void;
  tab: GifTab;
}) {
  const [toast, setToast] = useState<string | undefined>();
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = (text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(undefined), 1800);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const data = useGifGroup(context, () => say('ステッカーを保存できませんでした'));
  const dark = tab === 'camera';
  const [feedHome, setFeedHome] = useState(0);

  return (
    <div style={styles.app} data-testid="group-app">
      <div style={{ ...styles.screen, display: tab === 'feed' ? 'block' : 'none' }}>
        <SpiralFeed
          active={tab === 'feed'}
          data={data}
          groupName={groupName}
          homeSignal={feedHome}
          onOpenCamera={() => onTabChange('camera')}
          urls={context.urls}
        />
      </div>
      {tab === 'camera' ? (
        <div style={styles.screen}>
          <GifCamera
            api={context.api}
            groupId={context.groupId}
            groupName={groupName}
            groups={data.live.data?.groups ?? []}
            onPosted={(count) => {
              void data.live.reload();
              onTabChange('feed');
              say(count > 1 ? `${count}つのグループに投稿しました` : '投稿しました');
            }}
          />
        </div>
      ) : null}
      <div style={{ ...styles.screen, display: tab === 'group' ? 'block' : 'none' }}>
        <GifGroupPage
          api={context.api}
          data={data}
          groupId={context.groupId}
          groupName={groupName}
          memberId={context.memberId}
          onOpenProfile={onOpenProfile}
          onOpenSwitcher={onOpenSwitcher}
          urls={context.urls}
        />
      </div>
      <nav
        aria-label="画面"
        style={{
          ...styles.nav,
          background: `linear-gradient(transparent, ${dark ? gifTheme.cameraBackground : gifTheme.background} 40%)`,
        }}
      >
        {tabs.map((item) => {
          const current = item.id === tab;
          return (
            <button
              aria-current={current ? 'page' : undefined}
              data-testid={`gif-tab-${item.id}`}
              key={item.id}
              onClick={() => {
                // Feed always brings back the newest post.
                if (item.id === 'feed') setFeedHome((value) => value + 1);
                onTabChange(item.id);
              }}
              style={{
                ...styles.tab,
                color: current ? (dark ? '#ffffff' : gifTheme.ink) : dark ? 'rgba(255,255,255,0.53)' : gifTheme.muted,
                fontWeight: current ? 700 : 400,
              }}
              type="button"
            >
              {item.label}
            </button>
          );
        })}
      </nav>
      <div aria-live="polite" style={{ ...styles.toast, opacity: toast ? 1 : 0 }}>
        {toast}
      </div>
    </div>
  );
}

const styles = {
  app: {
    background: gifTheme.background,
    fontFamily: gifTheme.font,
    height: '100%',
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
  nav: {
    bottom: 0,
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    left: 0,
    padding: '16px 8px max(env(safe-area-inset-bottom, 0px), 10px)',
    position: 'absolute',
    right: 0,
    zIndex: 40,
  },
  screen: { inset: 0, position: 'absolute' },
  tab: {
    background: 'none',
    border: 0,
    cursor: 'pointer',
    font: 'inherit',
    fontSize: 14,
    minHeight: 44,
  },
  toast: {
    background: gifTheme.ink,
    borderRadius: 99,
    color: gifTheme.paper,
    fontSize: 13,
    left: '50%',
    padding: '8px 14px',
    pointerEvents: 'none',
    position: 'absolute',
    top: 'calc(env(safe-area-inset-top, 0px) + 56px)',
    transform: 'translateX(-50%)',
    transition: 'opacity .25s',
    zIndex: 50,
  },
} satisfies Record<string, CSSProperties>;
