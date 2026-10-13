import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { FadeInView, PressableScale, Skeleton, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import type { GroupNotification } from './groupApiMapping';
import { formatRelativeTime, notificationSentence } from './groupNotificationLogic.ts';

const { space } = prototypeTokens;

const pollIntervalMs = 30_000;
// Long enough to see which rows were new before they count as read.
const markReadDelayMs = 1_500;
const clockIntervalMs = 30_000;

export type NotificationsState = {
  failed: boolean;
  // undefined until the first load finishes.
  items: readonly GroupNotification[] | undefined;
  markAllRead: () => void;
  reload: () => void;
  unread: number;
};

type Loaded = { failed: boolean; items: readonly GroupNotification[] | undefined };

// Loads on mount, every 30 seconds while the page is visible, when the page
// comes back to the front, and on demand. A failed reload keeps the last list.
export function useNotifications(api: GroupApi): NotificationsState {
  const [loaded, setLoaded] = useState<Loaded>({ failed: false, items: undefined });
  const mountedRef = useRef(true);
  // Only the newest request may change what is shown.
  const requestRef = useRef(0);

  const load = useCallback(() => {
    requestRef.current += 1;
    const request = requestRef.current;
    api.listNotifications().then(
      (items) => {
        if (mountedRef.current && request === requestRef.current) {
          setLoaded({ failed: false, items });
        }
      },
      () => {
        if (mountedRef.current && request === requestRef.current) {
          setLoaded((previous) => ({ ...previous, failed: true }));
        }
      },
    );
  }, [api]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      load();
    }, pollIntervalMs);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') load();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      mountedRef.current = false;
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [load]);

  const markAllRead = useCallback(() => {
    // Show them as read at once; the reload below puts the server's truth back.
    setLoaded((previous) =>
      previous.items
        ? { ...previous, items: previous.items.map((item) => ({ ...item, read: true })) }
        : previous,
    );
    api.markNotificationsRead().then(load, load);
  }, [api, load]);

  const unread = loaded.items?.filter((item) => !item.read).length ?? 0;

  return useMemo(
    () => ({
      failed: loaded.failed,
      items: loaded.items,
      markAllRead,
      reload: load,
      unread,
    }),
    [load, loaded.failed, loaded.items, markAllRead, unread],
  );
}

// "Now" for the relative times, refreshed on a timer instead of read in render.
function useNowMs(): number {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), clockIntervalMs);
    return () => clearInterval(timer);
  }, []);
  return nowMs;
}

function NotificationRow({
  isNew,
  nowMs,
  notification,
  onOpen,
}: {
  isNew: boolean;
  nowMs: number;
  notification: GroupNotification;
  onOpen: (notification: GroupNotification) => void;
}) {
  const sentence = notificationSentence(notification);
  const when = formatRelativeTime(notification.createdAt, nowMs);
  return (
    <PressableScale
      accessibilityHint="グループをひらきます。"
      accessibilityLabel={`${isNew ? '新着 ' : ''}${sentence}。${notification.groupName}、${when}`}
      accessibilityRole="button"
      onPress={() => onOpen(notification)}
      pressedScale={0.99}
      style={styles.row}
      testID="group-notification"
    >
      {/* The dot and the heavier text both say "new": never colour alone. */}
      <View accessible={false} style={styles.dotColumn}>
        {isNew ? <View style={styles.dot} testID="group-notification-new" /> : null}
      </View>
      <View style={styles.rowText}>
        <Text style={isNew ? styles.sentenceNew : styles.sentence}>{sentence}</Text>
        <Text numberOfLines={1} style={styles.meta}>
          {notification.groupName}
          {when ? `・${when}` : ''}
        </Text>
      </View>
    </PressableScale>
  );
}

export function NotificationsScreen({
  notifications,
  onBack,
  onOpen,
}: {
  notifications: NotificationsState;
  onBack: () => void;
  // Opening a notification leads to the Group, and to the ZINE when it has one.
  onOpen: (notification: GroupNotification) => void;
}) {
  const { failed, items, markAllRead, reload, unread } = notifications;
  const nowMs = useNowMs();

  // Which rows were new when the person looked: they keep that look until the
  // screen is left, even after the list has been marked read.
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(() => new Set());
  const freshUnread = items?.filter((item) => !item.read && !newIds.has(item.id)) ?? [];
  if (freshUnread.length > 0) {
    setNewIds(new Set([...newIds, ...freshUnread.map((item) => item.id)]));
  }

  // Marked read once, a moment after the screen shows something new.
  const markAllReadRef = useRef(markAllRead);
  const markedRef = useRef(false);
  useEffect(() => {
    markAllReadRef.current = markAllRead;
  });
  const hasUnread = unread > 0;
  useEffect(() => {
    if (!hasUnread || markedRef.current) return undefined;
    const timer = setTimeout(() => {
      markedRef.current = true;
      markAllReadRef.current();
    }, markReadDelayMs);
    return () => clearTimeout(timer);
  }, [hasUnread]);

  return (
    <View style={demoStyles.screen} testID="group-notifications">
      <StatusBar style="dark" />
      <View style={styles.bar}>
        <PressableScale
          accessibilityLabel="もどる"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.back}
          testID="group-notifications-back"
        >
          <Icon color={ui.color.ink} name="back" size={24} />
        </PressableScale>
        <Text accessibilityRole="header" style={styles.barTitle}>
          お知らせ
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} style={demoStyles.screen}>
        {failed ? (
          <View style={styles.failed} testID="group-notifications-failed">
            <DemoNotice role="alert">最新のお知らせを読みこめませんでした。</DemoNotice>
            <View style={demoStyles.row}>
              <DemoButton
                icon="refresh"
                label="もう一度読みこむ"
                onPress={reload}
                testID="group-notifications-retry"
              />
            </View>
          </View>
        ) : null}
        {items === undefined ? (
          failed ? null : (
            <View
              accessibilityLabel="お知らせを読みこんでいます"
              accessibilityRole="progressbar"
              accessible
              style={styles.loading}
              testID="group-notifications-loading"
            >
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} style={styles.loadingRow} />
              ))}
            </View>
          )
        ) : items.length === 0 ? (
          <FadeInView style={styles.empty} testID="group-notifications-empty">
            <Text style={styles.emptyText}>まだお知らせはありません。</Text>
          </FadeInView>
        ) : (
          <View testID="group-notifications-list">
            {items.map((item) => (
              <NotificationRow
                isNew={newIds.has(item.id)}
                key={item.id}
                notification={item}
                nowMs={nowMs}
                onOpen={onOpen}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: 'center',
    borderRadius: ui.radius.button,
    height: 44,
    justifyContent: 'center',
    marginLeft: -10,
    width: 44,
  },
  bar: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: space.xs,
    maxWidth: 520,
    paddingHorizontal: 20,
    paddingTop: space.sm,
    width: '100%',
  },
  barTitle: { ...ui.type.title, color: ui.color.ink, flex: 1 },
  content: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: 20,
    paddingTop: space.sm,
    width: '100%',
  },
  dot: {
    backgroundColor: ui.color.accent,
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  dotColumn: { alignItems: 'center', paddingTop: 5, width: 14 },
  empty: { alignItems: 'center', paddingVertical: space.xl },
  emptyText: { ...ui.type.body, color: ui.color.inkMuted },
  failed: { marginBottom: space.sm },
  loading: { gap: space.sm, marginTop: space.sm },
  loadingRow: { borderRadius: ui.radius.tile, height: 56, width: '100%' },
  meta: { ...ui.type.caption, color: ui.color.inkMuted, marginTop: 2 },
  row: {
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.xs,
    minHeight: 56,
    paddingVertical: space.sm + 2,
  },
  rowText: { flex: 1, minWidth: 0 },
  sentence: { ...ui.type.body, color: ui.color.ink },
  sentenceNew: { ...ui.type.bodyStrong, color: ui.color.ink },
});
