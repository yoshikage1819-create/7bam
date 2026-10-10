import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { DemoButton, DemoNotice, demoColor, demoStyles } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { Icon, type IconName } from '../ui/icons';
import {
  Avatar,
  AvatarStack,
  Chip,
  FadeImage,
  PopInView,
  PressableScale,
  Skeleton,
  ui,
} from '../ui/kit';
import { GroupApiError } from './groupApi';
import { avatarUriOf, formatMonthDay } from './groupLogic';
import type { GroupApiErrorCode, GroupMember, GroupPost } from './groupApiMapping';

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


type LoadingShape = 'grid' | 'hero' | 'list';

// Skeleton blocks shaped like the screen that is about to appear.
export function LoadingView({
  label,
  shape = 'hero',
  testID,
}: {
  label: string;
  shape?: LoadingShape;
  testID: string;
}) {
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      accessible
      style={demoStyles.screen}
      testID={testID}
    >
      <View style={groupStyles.loadingInner}>
        <Skeleton style={groupStyles.loadingEyebrow} />
        <Skeleton style={groupStyles.loadingTitle} />
        {shape === 'hero' ? <Skeleton style={groupStyles.loadingHero} /> : null}
        {shape === 'grid' ? (
          <View style={groupStyles.grid}>
            {Array.from({ length: 9 }, (_, index) => (
              <View key={index} style={groupStyles.tile}>
                <Skeleton style={groupStyles.loadingCell} />
              </View>
            ))}
          </View>
        ) : null}
        {shape === 'list' ? (
          <View style={groupStyles.loadingList}>
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} style={groupStyles.loadingRow} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Soft circle with an icon, the mark of empty and error states.
export function IconCircle({ name }: { name: IconName }) {
  return (
    <View accessible={false} style={groupStyles.iconCircle}>
      <Icon color={ui.color.accent} name={name} size={32} />
    </View>
  );
}

export function EmptyState({
  children,
  icon,
  text,
}: {
  children?: ReactNode;
  icon: IconName;
  text: string;
}) {
  return (
    <View style={groupStyles.empty}>
      <IconCircle name={icon} />
      <Text style={groupStyles.emptyText}>{text}</Text>
      {children}
    </View>
  );
}

export function ErrorView({
  compact = false,
  message,
  onRetry,
  retryLabel = 'もう一度読みこむ',
  testID,
}: {
  compact?: boolean;
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  testID: string;
}) {
  return (
    <View style={compact ? groupStyles.errorCompact : groupStyles.centeredBlock} testID={testID}>
      {compact ? null : <IconCircle name="refresh" />}
      <View style={groupStyles.errorNotice}>
        <DemoNotice role="alert">{message}</DemoNotice>
      </View>
      <View style={demoStyles.row}>
        <DemoButton
          icon="refresh"
          label={retryLabel}
          onPress={onRetry}
          testID={`${testID}-retry`}
          variant="primary"
        />
      </View>
    </View>
  );
}

// 更新 pill plus a quiet line when the latest reload did not work.
export function LiveStatus({
  live,
  testID,
}: {
  live: Pick<LiveData<unknown>, 'refresh' | 'refreshFailed' | 'refreshing'>;
  testID: string;
}) {
  const label = live.refreshing ? '更新しています' : '更新';
  return (
    <View style={groupStyles.liveWrap} testID={testID}>
      {live.refreshFailed ? (
        <DemoNotice>
          最新の内容を読みこめませんでした。いま見えているのは前回の内容です。
        </DemoNotice>
      ) : null}
      <PressableScale
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ disabled: live.refreshing }}
        disabled={live.refreshing}
        hitSlop={8}
        onPress={live.refresh}
        style={[groupStyles.livePill, live.refreshing ? groupStyles.livePillBusy : null]}
        testID={`${testID}-refresh`}
      >
        <Icon color={ui.color.inkMuted} name="refresh" size={14} strokeWidth={2.4} />
        <Text style={groupStyles.livePillLabel}>{label}</Text>
      </PressableScale>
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
  const [focused, setFocused] = useState(false);
  return (
    <View style={groupStyles.field}>
      <Text style={groupStyles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        maxLength={maxLength}
        onBlur={() => setFocused(false)}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onSubmitEditing={onSubmitEditing}
        placeholder={placeholder}
        placeholderTextColor={ui.color.inkSoft}
        style={[groupStyles.input, focused ? groupStyles.inputFocused : null]}
        testID={testID}
        value={value}
      />
    </View>
  );
}

export function PhotoPlaceholder({
  label = '写真を読みこんでいます',
  style,
}: {
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessibilityLabel={label} accessible style={groupStyles.photoPlaceholder}>
      <Skeleton style={[groupStyles.photoPlaceholderFill, style]} />
    </View>
  );
}

// Bold group name with the member avatars when the list is already loaded.
export function GroupHeader({
  caption,
  groupName,
  heading = false,
  members,
  urls,
}: {
  caption?: string;
  groupName: string;
  heading?: boolean;
  members?: readonly GroupMember[];
  // Signed photo URLs, so the Members' icons can be shown.
  urls?: PhotoUrls;
}) {
  return (
    <View style={groupStyles.header}>
      <View style={groupStyles.headerText}>
        {caption ? (
          <Text numberOfLines={1} style={groupStyles.headerCaption}>
            {caption}
          </Text>
        ) : null}
        <Text
          accessibilityRole={heading ? 'header' : undefined}
          numberOfLines={1}
          style={groupStyles.headerTitle}
        >
          {groupName}
        </Text>
      </View>
      {members && members.length > 0 ? (
        <AvatarStack
          members={members.map((member) => ({
            id: member.memberId,
            name: member.displayName,
            uri: urls ? avatarUriOf(member, urls) : undefined,
          }))}
          size={32}
        />
      ) : null}
    </View>
  );
}

export type GroupTabItem<T extends string> = { icon: IconName; label: string; name: T };

export function GroupTabBar<T extends string>({
  onSelect,
  selected,
  tabs,
}: {
  onSelect: (name: T) => void;
  selected: T;
  tabs: readonly GroupTabItem<T>[];
}) {
  return (
    <View style={groupStyles.tabBar}>
      <View accessibilityRole="tablist" style={groupStyles.tabBarInner}>
        {tabs.map((tab) => {
          const active = tab.name === selected;
          return (
            <View key={tab.name} style={groupStyles.tabSlot}>
              <PressableScale
                accessibilityLabel={tab.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => onSelect(tab.name)}
                pressedScale={0.92}
                style={groupStyles.tab}
                testID={`group-tab-${tab.name}`}
              >
                <Icon
                  color={active ? ui.color.ink : ui.color.inkSoft}
                  name={tab.icon}
                  size={24}
                  strokeWidth={active ? 2.4 : 2}
                />
                <Text style={[groupStyles.tabLabel, active ? groupStyles.tabLabelSelected : null]}>
                  {tab.label}
                </Text>
              </PressableScale>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// Dark fade behind the caption: a real gradient on web, stepped bands elsewhere.
function TileShade({ large }: { large: boolean }) {
  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, large ? webTileShadeLarge : webTileShade]}
      />
    );
  }
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[groupStyles.tileShadeBand, { height: '50%' }]} />
      <View style={[groupStyles.tileShadeBand, { height: '36%' }]} />
      <View style={[groupStyles.tileShadeBand, { height: '24%' }]} />
      <View style={[groupStyles.tileShadeBand, { height: '12%' }]} />
    </View>
  );
}

const webTileShade = {
  backgroundImage: 'linear-gradient(to top, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0) 52%)',
} as ViewStyle;
// A full-width photo needs only a short fade behind its one-line caption.
const webTileShadeLarge = {
  backgroundImage: 'linear-gradient(to top, rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0) 22%)',
} as ViewStyle;

export function PostTile({
  authorAvatarUri,
  authorName,
  disabled = false,
  large = false,
  onPress,
  post,
  selectionOrder,
  url,
}: {
  authorAvatarUri?: string;
  authorName?: string;
  disabled?: boolean;
  large?: boolean;
  onPress?: () => void;
  post: GroupPost;
  selectionOrder?: number;
  url: string | undefined;
}) {
  const kindLabel = post.kind === 'theme' ? 'Theme' : 'Other';
  // The tile is narrow: the name alone is shown, the kind is read out.
  const caption = authorName ?? kindLabel;
  const spokenCaption = authorName ? `${authorName}・${kindLabel}` : kindLabel;
  const label = `${formatMonthDay(post.localDate)}の写真、${spokenCaption}`;
  const selectable = Boolean(onPress) && !disabled;
  const content: ReactNode = (
    <View
      style={[
        groupStyles.tileInner,
        large ? groupStyles.tileInnerLarge : null,
        selectionOrder ? groupStyles.tileInnerSelected : null,
      ]}
    >
      {url ? (
        <FadeImage style={StyleSheet.absoluteFill} uri={url} />
      ) : (
        <Skeleton style={StyleSheet.absoluteFill} />
      )}
      <TileShade large={large} />
      <View pointerEvents="none" style={groupStyles.tileCaptionRow}>
        {authorName ? (
          <Avatar
            name={authorName}
            seed={post.authorId}
            size={large ? 24 : 18}
            uri={authorAvatarUri}
          />
        ) : null}
        <Text
          numberOfLines={1}
          style={[groupStyles.tileCaption, large ? groupStyles.tileCaptionLarge : null]}
        >
          {caption}
        </Text>
      </View>
      {selectionOrder ? (
        <PopInView style={groupStyles.tileBadge}>
          <Text style={groupStyles.tileBadgeLabel}>{selectionOrder}</Text>
        </PopInView>
      ) : selectable ? (
        <View pointerEvents="none" style={groupStyles.tileRing} />
      ) : null}
    </View>
  );

  if (!onPress) {
    return (
      <View
        accessibilityLabel={label}
        accessibilityRole="image"
        accessible
        style={[groupStyles.tile, large ? groupStyles.tileLarge : null]}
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
      style={({ pressed }) => [
        groupStyles.tile,
        large ? groupStyles.tileLarge : null,
        selectionOrder ? groupStyles.tileSelected : null,
        disabled ? groupStyles.tileDisabled : null,
        pressed ? groupStyles.tilePressed : null,
      ]}
      testID="group-photo-tile"
    >
      {content}
    </Pressable>
  );
}

// One Member's photo in the "みんなの今日" feed: who, which kind, then the photo.
// The whole item is a single labelled element; the photo stays inside the group.
export function OthersPostItem({
  authorAvatarUri,
  authorName,
  post,
  url,
}: {
  authorAvatarUri?: string;
  authorName: string;
  post: GroupPost;
  url: string | undefined;
}) {
  const kindLabel = post.kind === 'theme' ? 'Theme' : 'Other';
  return (
    <View
      accessibilityLabel={`${authorName}さんの今日の写真、${kindLabel}`}
      accessibilityRole="image"
      accessible
      style={groupStyles.feedItem}
      testID="group-today-other-post"
    >
      <View style={groupStyles.feedHeader}>
        <Avatar name={authorName} seed={post.authorId} size={32} uri={authorAvatarUri} />
        <Text numberOfLines={1} style={groupStyles.feedName}>
          {authorName}
        </Text>
        <Chip label={kindLabel} tone={post.kind === 'theme' ? 'accent' : 'neutral'} />
      </View>
      {url ? (
        <FadeImage style={groupStyles.feedPhoto} uri={url} />
      ) : (
        <Skeleton style={groupStyles.feedPhoto} />
      )}
    </View>
  );
}

const { space, type } = prototypeTokens;

const monospace = Platform.select({
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  ios: 'Menlo',
});

export const groupStyles = StyleSheet.create({
  // Floating sheet for the photo selection actions.
  actionBar: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.sheet,
    maxWidth: 488,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    paddingTop: space.md,
    width: '100%',
    ...ui.shadow.floating,
  },
  actionCount: { color: ui.color.ink, fontSize: 15, fontWeight: '800', lineHeight: 20 },
  actionDock: {
    alignItems: 'center',
    bottom: space.sm,
    left: 0,
    paddingHorizontal: space.md,
    position: 'absolute',
    right: 0,
  },
  body: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: space.lg },
  centeredBlock: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: space.lg,
  },
  content: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl + space.md,
    paddingHorizontal: 20,
    paddingTop: space.sm,
    width: '100%',
  },
  contentWithDock: { paddingBottom: 200 },
  dateHeading: {
    color: ui.color.ink,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  empty: { alignItems: 'center', marginTop: space.xl, paddingHorizontal: space.md },
  emptyAction: { alignSelf: 'stretch', marginTop: space.md },
  emptyText: {
    color: ui.color.inkMuted,
    marginTop: space.md,
    textAlign: 'center',
    ...type.body,
  },
  errorCompact: { alignItems: 'flex-start' },
  errorNotice: { maxWidth: 420, width: '100%' },
  feedEmpty: { color: ui.color.inkMuted, ...type.body },
  feedHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginBottom: space.sm,
    minHeight: 36,
  },
  feedItem: { marginTop: space.md },
  feedName: { color: ui.color.ink, flexShrink: 1, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  feedPhoto: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
    width: '100%',
  },
  field: { marginTop: space.md },
  fieldLabel: {
    color: ui.color.inkMuted,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginLeft: 4,
  },
  fullWidth: { alignSelf: 'stretch' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -3,
    marginTop: space.xs,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'space-between',
    minHeight: 44,
  },
  headerCaption: {
    color: ui.color.inkMuted,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  headerText: { flex: 1 },
  headerTitle: {
    color: ui.color.ink,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  heroBody: { color: ui.color.inkMuted, marginTop: space.sm, ...type.body },
  heroCard: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.sheet,
    marginTop: space.md,
    padding: space.lg,
    ...ui.shadow.card,
  },
  heroProgress: {
    color: ui.color.inkMuted,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginBottom: space.sm,
    marginTop: space.lg - 4,
  },
  heroTitle: {
    color: ui.color.ink,
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1.4,
    lineHeight: 50,
    marginTop: 14,
  },
  iconCircle: {
    alignItems: 'center',
    backgroundColor: ui.color.accentSoft,
    borderRadius: 40,
    height: 80,
    justifyContent: 'center',
    width: 80,
  },
  input: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 16,
    borderWidth: 1.5,
    color: ui.color.ink,
    fontSize: 17,
    lineHeight: 22,
    marginTop: space.xs,
    minHeight: 56,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm,
  },
  inputFocused: { borderColor: ui.color.ink },
  inviteCard: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.card,
    marginTop: space.md,
    padding: space.md,
    ...ui.shadow.card,
  },
  inviteUrl: {
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: 16,
    color: ui.color.ink,
    fontFamily: monospace,
    fontSize: 16,
    lineHeight: 20,
    minHeight: 96,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    textAlignVertical: 'top',
  },
  liveWrap: { alignItems: 'center', marginTop: space.lg },
  livePill: {
    alignItems: 'center',
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: ui.radius.chip,
    flexDirection: 'row',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: space.md - 2,
    paddingVertical: 6,
  },
  livePillBusy: { opacity: 0.55 },
  livePillLabel: { color: ui.color.inkMuted, fontSize: 13, fontWeight: '700', lineHeight: 18 },
  loadingCell: { borderRadius: 14, flex: 1 },
  loadingEyebrow: { borderRadius: 8, height: 16, width: 120 },
  loadingHero: {
    aspectRatio: 4 / 5,
    borderRadius: ui.radius.sheet,
    marginTop: space.md,
    width: '100%',
  },
  loadingInner: {
    alignSelf: 'center',
    gap: space.sm,
    maxWidth: 520,
    paddingHorizontal: 20,
    paddingTop: space.lg,
    width: '100%',
  },
  loadingList: { gap: space.sm, marginTop: space.sm },
  loadingRow: { borderRadius: ui.radius.card, height: 108, width: '100%' },
  loadingTitle: { borderRadius: 12, height: 44, width: '70%' },
  memberCard: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.card,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    ...ui.shadow.card,
  },
  memberSkeleton: { borderRadius: ui.radius.card, height: 60, width: '100%' },
  memberName: { color: ui.color.ink, flex: 1, fontSize: 16, fontWeight: '600', lineHeight: 22 },
  memberRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm + 2,
    minHeight: 52,
    paddingVertical: space.xs,
  },
  onboardContent: {
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    maxWidth: 520,
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
    width: '100%',
  },
  onboardBody: { color: ui.color.inkMuted, marginTop: space.sm, ...type.body },
  onboardCaption: {
    color: ui.color.inkMuted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    lineHeight: 18,
    marginTop: 2,
  },
  onboardHeadline: {
    color: ui.color.ink,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 38,
    marginTop: space.lg,
  },
  onboardSkip: { marginTop: space.sm },
  onboardSubmit: { marginTop: space.lg },
  pageLabel: { color: demoColor.textPrimary, ...type.body },
  pageTitle: {
    color: ui.color.ink,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 38,
    marginTop: space.sm,
  },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  photoPlaceholder: { aspectRatio: 3 / 4, width: '100%' },
  photoPlaceholderFill: { borderRadius: ui.radius.photo, flex: 1 },
  preparing: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: ui.radius.chip,
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  preview: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: 24,
    width: '100%',
  },
  readerBack: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  readerBar: { alignItems: 'center', flexDirection: 'row', gap: space.sm + 2, marginTop: 14 },
  readerCanvas: { borderRadius: 20, marginTop: space.md, overflow: 'hidden' },
  readerContent: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: 20,
    paddingTop: space.sm + 2,
    width: '100%',
  },
  readerPageLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
  },
  readerPager: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space.md,
  },
  readerPlaceholder: { backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  readerScreen: { backgroundColor: ui.color.ink, flex: 1 },
  readerTitle: {
    color: ui.color.onInk,
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  screenIntro: { color: ui.color.inkMuted, marginTop: space.xs, ...type.body },
  sectionLabel: {
    color: ui.color.inkMuted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    lineHeight: 18,
  },
  sectionTitle: {
    color: ui.color.ink,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 26,
    marginBottom: space.sm,
  },
  stack: { gap: space.sm, marginTop: space.md },
  youName: {
    color: ui.color.ink,
    flex: 1,
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  youNote: { color: ui.color.inkMuted, marginTop: space.sm, ...type.body },
  youRow: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  tabBar: {
    backgroundColor: ui.color.surface,
    borderTopColor: ui.color.hairline,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabBarInner: {
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    maxWidth: 520,
    width: '100%',
  },
  tab: {
    alignItems: 'center',
    gap: 3,
    justifyContent: 'center',
    minHeight: 56,
    paddingBottom: 6,
    paddingTop: 7,
  },
  tabLabel: {
    color: ui.color.inkMuted,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  tabLabelSelected: { color: ui.color.ink, fontWeight: '800' },
  tabMark: { borderRadius: 2, height: 3, marginTop: space.xs, width: 28 },
  tabMarkSelected: { backgroundColor: demoColor.actionPrimary },
  tabSlot: { flex: 1 },
  tile: {
    aspectRatio: 3 / 4,
    padding: 3,
    width: '33.3333%',
  },
  tileBadge: {
    alignItems: 'center',
    backgroundColor: ui.color.accentStrong,
    borderColor: ui.color.surface,
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: space.xs,
    top: space.xs,
    width: 28,
  },
  tileBadgeLabel: { color: ui.color.onInk, fontSize: 13, fontWeight: '800', lineHeight: 16 },
  tileCaption: {
    color: ui.color.onInk,
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { height: 1, width: 0 },
    textShadowRadius: 3,
  },
  tileCaptionLarge: { fontSize: 14, lineHeight: 20 },
  tileCaptionRow: {
    alignItems: 'center',
    bottom: 7,
    flexDirection: 'row',
    gap: 5,
    left: 8,
    position: 'absolute',
    right: 8,
  },
  tileDisabled: { opacity: 0.4 },
  tileInner: {
    backgroundColor: ui.color.skeleton,
    borderColor: 'transparent',
    borderRadius: 14,
    borderWidth: 3,
    flex: 1,
    overflow: 'hidden',
  },
  tileInnerLarge: { borderRadius: 24 },
  tileInnerSelected: { borderColor: ui.color.accent },
  tileLarge: { padding: 0, width: '100%' },
  tilePressed: { opacity: 0.88 },
  tileRing: {
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 13,
    borderWidth: 2,
    height: 26,
    position: 'absolute',
    right: space.xs,
    top: space.xs,
    width: 26,
  },
  tileSelected: {},
  tileShadeBand: {
    backgroundColor: 'rgba(0, 0, 0, 0.14)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  zineCard: { alignItems: 'center', flexDirection: 'row', gap: 14, padding: space.sm + 2 },
  zineCover: { aspectRatio: 3 / 4, borderRadius: 14, width: 84 },
  zineCoverPlaceholder: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: 14,
    width: 84,
  },
  zineMeta: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 8 },
  zineMetaText: { color: ui.color.inkMuted, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  zineText: { flex: 1 },
  zineTitle: {
    color: ui.color.ink,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
    lineHeight: 23,
  },
});

