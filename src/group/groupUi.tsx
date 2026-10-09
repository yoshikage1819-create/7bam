import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DemoButton, DemoNotice, demoColor, demoStyles } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { GroupApiError } from './groupApi';
import { formatMonthDay } from './groupLogic';
import type { GroupApiErrorCode, GroupPost } from './groupApiMapping';

export function errorCodeOf(error: unknown): GroupApiErrorCode {
  return error instanceof GroupApiError ? error.code : 'UNKNOWN';
}

// Called from event handlers and effects only, never during render.
export function createUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export type PhotoUrls = Readonly<Record<string, string>>;

// Keeps the previous object when nothing changed so screens do not re-render.
export function mergePhotoUrls(previous: PhotoUrls, found: PhotoUrls): PhotoUrls {
  let next: Record<string, string> | undefined;
  for (const [path, url] of Object.entries(found)) {
    if (previous[path] !== url) {
      next = next ?? { ...previous };
      next[path] = url;
    }
  }
  return next ?? previous;
}

export type LiveData<T> = {
  data: T | undefined;
  errorCode: GroupApiErrorCode;
  refresh: () => void;
  refreshFailed: boolean;
  refreshing: boolean;
  reload: () => Promise<void>;
  status: 'loading' | 'ready' | 'error';
};

type LiveState<T> = {
  data: T | undefined;
  errorCode: GroupApiErrorCode;
  failed: boolean;
  status: 'loading' | 'ready' | 'error';
};

// Loads on mount, then again on a timer, when the page becomes visible, and on
// demand. A failed reload keeps the last good data and only raises a flag.
// intervalMs of 0 turns the timer off.
export function useLiveData<T>(load: () => Promise<T>, intervalMs: number): LiveData<T> {
  const [state, setState] = useState<LiveState<T>>({
    data: undefined,
    errorCode: 'UNKNOWN',
    failed: false,
    status: 'loading',
  });
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Promise<void> | undefined>(undefined);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Without force a reload that is already running is reused; with force a
  // new one starts after it, so a result older than a change is never final.
  const run = useCallback((force: boolean): Promise<void> => {
    const current = inFlightRef.current;
    if (current && !force) return current;
    const promise: Promise<void> = (current ?? Promise.resolve())
      .then(() => loadRef.current())
      .then(
        (data) => {
          if (!mountedRef.current) return;
          setState({ data, errorCode: 'UNKNOWN', failed: false, status: 'ready' });
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          const errorCode = errorCodeOf(error);
          setState((previous) =>
            previous.data !== undefined
              ? { ...previous, errorCode, failed: true }
              : { data: undefined, errorCode, failed: true, status: 'error' },
          );
        },
      )
      .then(() => {
        if (inFlightRef.current === promise) inFlightRef.current = undefined;
      });
    inFlightRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    void run(false);
    const timer =
      intervalMs > 0
        ? setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
              return;
            }
            void run(false);
          }, intervalMs)
        : undefined;
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void run(false);
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      if (timer !== undefined) clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [intervalMs, run]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void run(true).then(() => {
      if (mountedRef.current) setRefreshing(false);
    });
  }, [run]);

  const reload = useCallback(() => run(true), [run]);

  return {
    data: state.data,
    errorCode: state.errorCode,
    refresh,
    refreshFailed: state.failed && state.data !== undefined,
    refreshing,
    reload,
    status: state.status,
  };
}

export function LoadingView({ label, testID }: { label: string; testID: string }) {
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      accessible
      style={[demoStyles.screen, groupStyles.centered]}
      testID={testID}
    >
      <ActivityIndicator color={demoColor.actionPrimary} size="large" />
    </View>
  );
}

export function ErrorView({
  message,
  onRetry,
  retryLabel = 'もう一度読みこむ',
  testID,
}: {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  testID: string;
}) {
  return (
    <View style={groupStyles.centeredBlock} testID={testID}>
      <DemoNotice role="alert">{message}</DemoNotice>
      <View style={demoStyles.row}>
        <DemoButton
          label={retryLabel}
          onPress={onRetry}
          testID={`${testID}-retry`}
          variant="primary"
        />
      </View>
    </View>
  );
}

// 更新 button plus a quiet line when the latest reload did not work.
export function LiveStatus({
  live,
  testID,
}: {
  live: Pick<LiveData<unknown>, 'refresh' | 'refreshFailed' | 'refreshing'>;
  testID: string;
}) {
  return (
    <View testID={testID}>
      {live.refreshFailed ? (
        <DemoNotice>
          最新の内容を読みこめませんでした。いま見えているのは前回の内容です。
        </DemoNotice>
      ) : null}
      <View style={demoStyles.row}>
        <DemoButton
          disabled={live.refreshing}
          label={live.refreshing ? '更新しています' : '更新'}
          onPress={live.refresh}
          testID={`${testID}-refresh`}
          variant="quiet"
        />
      </View>
    </View>
  );
}

export function LabeledInput({
  label,
  maxLength,
  onChangeText,
  onSubmitEditing,
  placeholder,
  testID,
  value,
}: {
  label: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  onSubmitEditing?: () => void;
  placeholder: string;
  testID: string;
  value: string;
}) {
  return (
    <View style={demoStyles.section}>
      <Text style={demoStyles.context}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        maxLength={maxLength}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        placeholder={placeholder}
        placeholderTextColor={demoColor.hairline}
        style={groupStyles.input}
        testID={testID}
        value={value}
      />
    </View>
  );
}

export function PhotoPlaceholder({ label = '写真を読みこんでいます' }: { label?: string }) {
  return (
    <View
      accessibilityLabel={label}
      accessible
      style={groupStyles.photoPlaceholder}
    >
      <Text style={demoStyles.context}>読みこみ中</Text>
    </View>
  );
}

export function PostTile({
  authorName,
  disabled = false,
  onPress,
  post,
  selectionOrder,
  url,
}: {
  authorName?: string;
  disabled?: boolean;
  onPress?: () => void;
  post: GroupPost;
  selectionOrder?: number;
  url: string | undefined;
}) {
  const kindLabel = post.kind === 'theme' ? 'Theme' : 'Other';
  const caption = authorName ? `${authorName}・${kindLabel}` : kindLabel;
  const label = `${formatMonthDay(post.localDate)}の写真、${caption}`;
  const content: ReactNode = (
    <>
      {url ? (
        <Image
          accessible={false}
          resizeMode="cover"
          source={{ uri: url }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <Text numberOfLines={1} style={groupStyles.tileCaption}>
        {caption}
      </Text>
      {selectionOrder ? (
        <View style={groupStyles.tileBadge}>
          <Text style={groupStyles.tileBadgeLabel}>{selectionOrder}</Text>
        </View>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        accessibilityLabel={label}
        accessibilityRole="image"
        accessible
        style={groupStyles.tile}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityHint={
        selectionOrder
          ? 'もう一度押すと、えらぶのをやめます。'
          : disabled
            ? 'これ以上はえらべません。'
            : 'ZINEに入れる写真としてえらびます。'
      }
      accessibilityLabel={
        selectionOrder ? `${label}、${selectionOrder}ページ目にえらび中` : label
      }
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: Boolean(selectionOrder) }}
      disabled={disabled}
      onPress={onPress}
      style={[
        groupStyles.tile,
        selectionOrder ? groupStyles.tileSelected : null,
        disabled ? groupStyles.tileDisabled : null,
      ]}
      testID="group-photo-tile"
    >
      {content}
    </Pressable>
  );
}

const { radius, space, type } = prototypeTokens;

export const groupStyles = StyleSheet.create({
  actionBar: {
    alignSelf: 'center',
    backgroundColor: demoColor.cardSurface,
    borderTopColor: demoColor.hairline,
    borderTopWidth: 1,
    maxWidth: 520,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    width: '100%',
  },
  body: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: space.lg },
  centeredBlock: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: space.lg,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  input: {
    backgroundColor: demoColor.cardSurface,
    borderColor: demoColor.hairline,
    borderRadius: radius.action,
    borderWidth: 1,
    color: demoColor.textPrimary,
    marginTop: space.xs,
    minHeight: 48,
    paddingHorizontal: space.md,
    ...type.body,
  },
  pageLabel: { color: demoColor.textPrimary, ...type.body },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  photoPlaceholder: {
    alignItems: 'center',
    aspectRatio: 3 / 4,
    backgroundColor: demoColor.hairline,
    borderRadius: 6,
    justifyContent: 'center',
    width: '100%',
  },
  preparing: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginTop: space.md },
  preview: { aspectRatio: 3 / 4, borderRadius: 6, width: '100%' },
  tabBar: {
    backgroundColor: demoColor.cardSurface,
    borderTopColor: demoColor.hairline,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  tab: { alignItems: 'center', flex: 1, maxWidth: 180, minHeight: 56, paddingTop: space.sm },
  tabLabel: { color: demoColor.textSecondary, ...type.body },
  tabLabelSelected: { color: demoColor.textPrimary, fontWeight: '700' },
  tabMark: { borderRadius: 2, height: 3, marginTop: space.xs, width: 28 },
  tabMarkSelected: { backgroundColor: demoColor.actionPrimary },
  tile: {
    aspectRatio: 3 / 4,
    backgroundColor: demoColor.hairline,
    borderRadius: 4,
    overflow: 'hidden',
    width: '31.5%',
  },
  tileBadge: {
    alignItems: 'center',
    backgroundColor: demoColor.actionPrimary,
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: space.xs,
    top: space.xs,
    width: 28,
  },
  tileBadgeLabel: { color: demoColor.onActionPrimary, ...type.context },
  tileCaption: {
    backgroundColor: 'rgba(23, 23, 23, 0.6)',
    bottom: 0,
    color: demoColor.onActionPrimary,
    left: 0,
    paddingHorizontal: space.xs,
    position: 'absolute',
    right: 0,
    ...type.context,
  },
  tileDisabled: { opacity: 0.4 },
  tileSelected: { borderColor: demoColor.actionPrimary, borderWidth: 3 },
  zineCard: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  zineCover: { aspectRatio: 3 / 4, borderRadius: 4, width: 72 },
  zineCoverPlaceholder: {
    aspectRatio: 3 / 4,
    backgroundColor: demoColor.hairline,
    borderRadius: 4,
    width: 72,
  },
  zineText: { flex: 1 },
  zineTitle: { color: demoColor.textPrimary, ...type.body, fontWeight: '700' },
});
