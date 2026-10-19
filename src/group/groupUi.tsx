import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { DemoButton, DemoNotice, demoColor, demoStyles } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { Icon, type IconName } from '../ui/icons';
import {
  Avatar,
  AvatarStack,
  FadeImage,
  PopInView,
  PressableScale,
  Skeleton,
  ui,
  useReducedMotion,
} from '../ui/kit';
import { GroupApiError } from './groupApi';
import { avatarUriOf, formatMonthDay } from './groupLogic';
import type { GroupApiErrorCode, GroupMember, GroupPost } from './groupApiMapping';
import { themeSlotLabel } from './groupThemes';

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

// A small quiet icon, the mark of empty and error states (no decorative disc).
export function IconCircle({ name }: { name: IconName }) {
  return (
    <View accessible={false} style={groupStyles.iconCircle}>
      <Icon color={ui.color.inkMuted} name={name} size={28} />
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

// A quiet 更新 control plus a line when the latest reload did not work.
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
// With onPressName the name is a button (the Group switcher opens from it).
export function GroupHeader({
  caption,
  compact = false,
  groupName,
  heading = false,
  members,
  nameTestID,
  onPressName,
  urls,
}: {
  caption?: string;
  // Small context line (Today): the group name is quiet, not a page title.
  compact?: boolean;
  groupName: string;
  heading?: boolean;
  members?: readonly GroupMember[];
  nameTestID?: string;
  onPressName?: () => void;
  // Signed photo URLs, so the Members' icons can be shown.
  urls?: PhotoUrls;
}) {
  const titleStyle = compact ? groupStyles.headerTitleCompact : groupStyles.headerTitle;
  return (
    <View style={groupStyles.header}>
      <View style={groupStyles.headerText}>
        {caption ? (
          <Text numberOfLines={1} style={groupStyles.headerCaption}>
            {caption}
          </Text>
        ) : null}
        {onPressName ? (
          <PressableScale
            accessibilityHint="ほかのグループにきりかえたり、あたらしいグループをつくったりします。"
            accessibilityLabel={`グループをきりかえる。いまは${groupName}`}
            accessibilityRole="button"
            onPress={onPressName}
            pressedScale={0.98}
            style={groupStyles.headerSwitch}
            testID={nameTestID}
          >
            <Text numberOfLines={1} style={[titleStyle, groupStyles.headerSwitchTitle]}>
              {groupName}
            </Text>
            {/* A down chevron: the left chevron turned a quarter. Decoration only. */}
            <View accessible={false} style={groupStyles.headerChevron}>
              <Icon color={ui.color.inkMuted} name="back" size={20} />
            </View>
          </PressableScale>
        ) : (
          <Text
            accessibilityRole={heading ? 'header' : undefined}
            numberOfLines={1}
            style={titleStyle}
          >
            {groupName}
          </Text>
        )}
      </View>
      {members && members.length > 0 ? (
        <AvatarStack
          members={members.map((member) => ({
            id: member.memberId,
            name: member.displayName,
            uri: urls ? avatarUriOf(member, urls) : undefined,
          }))}
          size={compact ? 28 : 32}
        />
      ) : null}
    </View>
  );
}

const layoutTolerance = 1;

export type PagerItem = {
  // Short name under the dots and the spoken name of the dot.
  label: string;
  // A page that does something while it is on screen (the camera) is given a
  // function; it is told whether it is the current page.
  node: ReactNode | ((state: { active: boolean }) => ReactNode);
  dotTestID: string;
  // A small icon in place of the dot (the Camera page).
  icon?: IconName;
};

// The app's main pages side by side: swipe sideways (or press a dot) to move.
// Every page stays mounted, so each keeps its data and its scroll position.
// `page` is the single source of truth; scrolling reports the page it lands
// on, and a changed `page` scrolls the pager there.
export function PagerShell({
  homeIndex = 0,
  items,
  onChange,
  page,
}: {
  // The page that follows the last one (Profile is followed by Today).
  homeIndex?: number;
  items: readonly PagerItem[];
  onChange: (index: number) => void;
  page: number;
}) {
  const screen = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [size, setSize] = useState<{ height: number; width: number } | undefined>();
  const scrollRef = useRef<ScrollView>(null);
  const offsetRef = useRef(0);
  const alignedWidthRef = useRef<number | undefined>(undefined);
  // The offset a glide (page change by a dot, key or code) is heading for.
  // Scroll events on the way are ignored, so the pages passed on the way do not
  // flash as the current page (the Camera page would start and stop).
  const glideRef = useRef<{ timer: ReturnType<typeof setTimeout>; x: number } | undefined>(
    undefined,
  );
  const width = size?.width ?? screen.width;
  const height = size?.height ?? screen.height;
  const lastIndex = items.length - 1;
  // Where the pager starts (native): the page being opened, never page 0 first.
  const [initialOffset] = useState(() => page * screen.width);

  // A layout effect, so the first alignment happens before the first paint:
  // the pager never shows page 0 and then jumps to the page being returned to.
  useLayoutEffect(() => {
    const view = scrollRef.current;
    if (!view) return;
    // The first alignment (coming back from a full-screen route) jumps; a later
    // page change glides unless the person asked for less motion.
    const animated =
      !reducedMotion && alignedWidthRef.current !== undefined && alignedWidthRef.current === width;
    alignedWidthRef.current = width;
    // A scroll that is already on its way to this page must not be restarted.
    if (Math.round(offsetRef.current / width) === page) return;
    if (glideRef.current) clearTimeout(glideRef.current.timer);
    glideRef.current = animated
      ? {
          // A glide that never reports its end must not block the pager.
          timer: setTimeout(() => {
            glideRef.current = undefined;
          }, 900),
          x: page * width,
        }
      : undefined;
    view.scrollTo({ animated, x: page * width, y: 0 });
  }, [page, reducedMotion, width]);
  useEffect(
    () => () => {
      if (glideRef.current) clearTimeout(glideRef.current.timer);
    },
    [],
  );

  const endGlide = () => {
    if (!glideRef.current) return;
    clearTimeout(glideRef.current.timer);
    glideRef.current = undefined;
  };

  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    offsetRef.current = x;
    if (width <= 0) return;
    const glide = glideRef.current;
    if (glide) {
      if (Math.abs(x - glide.x) > 1) return;
      endGlide();
    }
    const index = Math.min(lastIndex, Math.max(0, Math.round(x / width)));
    if (index !== page) onChange(index);
  };

  // Arrow keys move one page; from the last page "next" is the home page
  // (Profile is followed by Today), and the first page has nothing before it.
  // Typing in a field keeps its own arrow keys.
  const stepRef = useRef<(delta: number) => void>(() => undefined);
  useEffect(() => {
    stepRef.current = (delta) => {
      if (delta > 0) onChange(page >= lastIndex ? homeIndex : page + 1);
      else if (page > 0) onChange(page - 1);
    };
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      stepRef.current(event.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <View style={groupStyles.pagerRoot} testID="group-pager">
      <View
        onLayout={(event) => {
          const { height: nextHeight, width: nextWidth } = event.nativeEvent.layout;
          if (nextWidth <= 0 || nextHeight <= 0) return;
          setSize((previous) =>
            previous &&
            Math.abs(previous.width - nextWidth) < layoutTolerance &&
            Math.abs(previous.height - nextHeight) < layoutTolerance
              ? previous
              : { height: nextHeight, width: nextWidth },
          );
        }}
        style={groupStyles.pagerViewport}
      >
        <ScrollView
          bounces={false}
          decelerationRate="fast"
          horizontal
          onMomentumScrollEnd={settle}
          onScrollBeginDrag={endGlide}
          onScroll={settle}
          overScrollMode="never"
          pagingEnabled
          contentOffset={{ x: initialOffset, y: 0 }}
          ref={scrollRef}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={false}
          style={groupStyles.pagerScroll}
        >
          {items.map((item, index) => (
            <View key={item.dotTestID} style={{ height, width }}>
              {typeof item.node === 'function' ? item.node({ active: index === page }) : item.node}
            </View>
          ))}
        </ScrollView>
      </View>
      <View style={groupStyles.dotsBar}>
        <View accessibilityRole="tablist" style={groupStyles.dotsRow}>
          {items.map((item, index) => {
            const current = index === page;
            return (
              <PressableScale
                accessibilityLabel={item.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: current }}
                aria-selected={current}
                key={item.dotTestID}
                onPress={() => onChange(index)}
                pressedScale={0.9}
                style={groupStyles.dotHit}
                testID={item.dotTestID}
              >
                {item.icon ? (
                  <Icon
                    color={current ? ui.color.ink : ui.color.inkSoft}
                    name={item.icon}
                    size={22}
                    strokeWidth={current ? 2.4 : 2}
                  />
                ) : (
                  <View style={[groupStyles.dot, current ? groupStyles.dotCurrent : null]} />
                )}
              </PressableScale>
            );
          })}
        </View>
        {/* The name is written out too, so the position never rests on size alone. */}
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={groupStyles.dotsLabel}
          testID="group-pager-label"
        >
          {items[Math.min(page, lastIndex)]?.label ?? ''}
        </Text>
      </View>
    </View>
  );
}

export function PostTile({
  authorAvatarUri,
  authorName,
  disabled = false,
  footer,
  large = false,
  onPress,
  post,
  selectionOrder,
  url,
}: {
  authorAvatarUri?: string;
  authorName?: string;
  disabled?: boolean;
  // Controls under a plain (not selectable) tile, e.g. taking the post back.
  footer?: ReactNode;
  large?: boolean;
  onPress?: () => void;
  post: GroupPost;
  selectionOrder?: number;
  url: string | undefined;
}) {
  const kindLabel = post.kind === 'theme' ? 'Theme' : 'Other';
  // A Theme post of a day with three Themes says which one: 朝 / 昼 / 夜.
  const slotLabel =
    post.kind === 'theme' && post.themeSlot !== undefined
      ? themeSlotLabel(post.themeSlot)
      : undefined;
  // Nothing is drawn over the photo: the author (or the kind) sits on a line below it.
  const caption = authorName ?? kindLabel;
  const spokenKind = slotLabel ? `${slotLabel}の${kindLabel}` : kindLabel;
  const spokenCaption = authorName ? `${authorName}・${spokenKind}` : spokenKind;
  const label = `${formatMonthDay(post.localDate)}の写真、${spokenCaption}`;
  const selectable = Boolean(onPress) && !disabled;
  const content: ReactNode = (
    <>
      <View style={groupStyles.tilePhotoWrap}>
        <View style={[groupStyles.tilePhoto, large ? groupStyles.tilePhotoLarge : null]}>
          {url ? (
            <FadeImage style={StyleSheet.absoluteFill} uri={url} />
          ) : (
            <Skeleton style={StyleSheet.absoluteFill} />
          )}
        </View>
        {selectionOrder ? (
          <>
            <View
              pointerEvents="none"
              style={[groupStyles.tileOutline, large ? groupStyles.tileOutlineLarge : null]}
            />
            <PopInView style={groupStyles.tileBadge}>
              <Text style={groupStyles.tileBadgeLabel}>{selectionOrder}</Text>
            </PopInView>
          </>
        ) : selectable ? (
          <View pointerEvents="none" style={groupStyles.tileRing} />
        ) : null}
      </View>
      <View pointerEvents="none" style={groupStyles.tileCaptionRow}>
        {authorName ? (
          <Avatar
            name={authorName}
            seed={post.authorId}
            size={large ? 22 : 16}
            uri={authorAvatarUri}
          />
        ) : null}
        <Text numberOfLines={1} style={groupStyles.tileCaption}>
          {slotLabel ? <Text style={groupStyles.tileSlot}>{`${slotLabel} `}</Text> : null}
          {caption}
        </Text>
      </View>
    </>
  );

  if (!onPress) {
    // The footer sits outside the labelled image so its controls stay reachable.
    return (
      <View style={[groupStyles.tile, large ? groupStyles.tileLarge : null]}>
        <View accessibilityLabel={label} accessibilityRole="image" accessible>
          {content}
        </View>
        {footer}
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

// Transparent room around a control smaller than 44 pt, given back by a
// negative margin so the layout does not move.
function tapArea(size: number) {
  const extra = Math.max(0, Math.ceil((44 - size) / 2));
  return { margin: -extra, padding: extra };
}

// A Member's icon that opens large when tapped. Without a photo it is the
// plain initial and not a button.
export function ZoomableAvatar({
  name,
  seed,
  size,
  testID,
  uri,
}: {
  name: string;
  seed?: string;
  size: number;
  testID?: string;
  uri: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const screen = useWindowDimensions();
  if (!uri) return <Avatar name={name} seed={seed} size={size} />;
  // Icons are stored at 320 px, so they are not shown larger than that.
  const edge = Math.min(320, screen.width - space.lg * 2, screen.height - 200);
  return (
    <>
      <Pressable
        accessibilityHint="アイコンを大きく表示します"
        accessibilityLabel={`${name}さんのアイコン`}
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        // At least 44 pt to tap without moving the icon: the web has no hitSlop.
        style={tapArea(size)}
        testID={testID}
      >
        <Avatar name={name} seed={seed} size={size} uri={uri} />
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <Pressable
          accessibilityLabel="閉じる"
          accessibilityRole="button"
          onPress={() => setOpen(false)}
          style={groupStyles.avatarZoomBackdrop}
          testID="group-avatar-zoom"
        >
          <Avatar name={name} seed={seed} size={edge} uri={uri} />
          <Text numberOfLines={1} style={groupStyles.avatarZoomName}>
            {name}
          </Text>
          <View style={groupStyles.avatarZoomClose}>
            <Icon color="#ffffff" name="close" size={22} />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

// One Member's photo in the "みんなの今日" feed: who and which kind above, then
// the photo with nothing drawn over it. The whole item is a single labelled
// element; the photo stays inside the group.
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
        <ZoomableAvatar name={authorName} seed={post.authorId} size={28} uri={authorAvatarUri} />
        <Text numberOfLines={1} style={groupStyles.feedName}>
          {authorName}
        </Text>
        <Text style={groupStyles.feedKind}>{kindLabel}</Text>
      </View>
      {url ? (
        <FadeImage style={groupStyles.feedPhoto} uri={url} />
      ) : (
        <Skeleton style={groupStyles.feedPhoto} />
      )}
    </View>
  );
}

const { space } = prototypeTokens;

const monospace = Platform.select({
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  ios: 'Menlo',
});

export const groupStyles = StyleSheet.create({
  avatarZoomBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.86)',
    flex: 1,
    gap: space.md,
    justifyContent: 'center',
    padding: space.lg,
  },
  avatarZoomClose: {
    alignItems: 'center',
    borderColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    marginTop: space.sm,
    width: 44,
  },
  avatarZoomName: { color: '#ffffff', fontSize: 18, fontWeight: '700', maxWidth: '100%' },
  // Floating sheet for the photo selection actions: the only shadow in the app
  // besides the toast, and a thin one.
  actionBar: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.sheet,
    maxWidth: 488,
    paddingBottom: space.sm + 2,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    width: '100%',
    ...ui.shadow.floating,
  },
  actionCount: {
    ...ui.type.bodyStrong,
    color: ui.color.ink,
  },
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
  contentGrow: { flexGrow: 1 },
  contentWithDock: { paddingBottom: 168 },
  // The date of a photo group: small and quiet; the Theme beside it is bolder.
  dateHeading: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
  },
  empty: { alignItems: 'center', marginTop: space.xl, paddingHorizontal: space.md },
  emptyAction: { alignSelf: 'stretch', marginTop: space.md },
  emptyText: {
    ...ui.type.body,
    color: ui.color.inkMuted,
    marginTop: space.sm,
    textAlign: 'center',
  },
  errorCompact: { alignItems: 'flex-start' },
  errorNotice: { maxWidth: 420, width: '100%' },
  feedEmpty: {
    ...ui.type.body,
    color: ui.color.inkMuted,
    marginTop: space.sm,
  },
  feedHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginBottom: space.sm,
    minHeight: 32,
  },
  feedItem: { marginTop: space.md },
  feedKind: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
  },
  feedName: {
    ...ui.type.bodyStrong,
    color: ui.color.ink,
    flex: 1,
    flexShrink: 1,
  },
  feedPhoto: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
    width: '100%',
  },
  field: { marginTop: space.md },
  fieldLabel: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
  },
  fullWidth: { alignSelf: 'stretch' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
    marginTop: space.sm,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'space-between',
    minHeight: 44,
  },
  headerCaption: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
  },
  headerChevron: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-90deg' }],
  },
  headerSwitch: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: space.xs,
    maxWidth: '100%',
    minHeight: 44,
  },
  headerSwitchTitle: { flexShrink: 1 },
  headerText: { flex: 1 },
  headerTitle: {
    ...ui.type.largeTitle,
    color: ui.color.ink,
  },
  headerTitleCompact: {
    ...ui.type.bodyStrong,
    color: ui.color.ink,
  },
  // Today before posting: the poster. Everything is centred on the Theme.
  heroBody: {
    ...ui.type.body,
    color: ui.color.inkMuted,
    marginTop: space.md,
    textAlign: 'center',
  },
  heroCard: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: space.xl,
    paddingTop: space.lg,
  },
  heroDate: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
    textAlign: 'center',
  },
  heroProgress: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
    marginBottom: space.xs + 2,
    textAlign: 'center',
  },
  heroProgressStart: { textAlign: 'left' },
  heroBar: { width: 120 },
  progressWrap: { alignItems: 'center', alignSelf: 'stretch', marginTop: space.lg },
  progressWrapStart: { alignItems: 'flex-start' },
  mineLabel: { marginBottom: space.sm, marginTop: space.md },
  entryNote: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
  },
  entryStack: { gap: space.sm, marginTop: space.sm },
  heroTitle: {
    color: ui.color.ink,
    marginTop: space.sm,
    textAlign: 'center',
  },
  heroActions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.xl },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 28,
  },
  input: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 12,
    borderWidth: 1,
    color: ui.color.ink,
    ...ui.type.body,
    fontSize: 16, // 16px minimum: iOS Safari zooms the page into smaller inputs.
    lineHeight: 22,
    marginTop: space.xs,
    minHeight: 52,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  inputFocused: { borderColor: ui.color.ink },
  inviteCard: { marginTop: space.md },
  inviteUrl: {
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: 12,
    color: ui.color.ink,
    fontFamily: monospace,
    fontSize: 16,
    lineHeight: 20,
    minHeight: 96,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    textAlignVertical: 'top',
  },
  // A group of one: one quiet line that leads to the invite.
  inviteLine: {
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'center',
    marginTop: space.md,
    minHeight: 44,
    paddingHorizontal: space.sm,
  },
  inviteLineLink: {
    ...ui.type.captionStrong,
    color: ui.color.ink,
    textDecorationLine: 'underline',
  },
  inviteLineText: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
    textAlign: 'center',
  },
  liveWrap: { alignItems: 'center', marginTop: space.lg },
  livePill: {
    alignItems: 'center',
    borderRadius: ui.radius.chip,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: space.md - 2,
    paddingVertical: 6,
  },
  livePillBusy: { opacity: 0.55 },
  livePillLabel: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
  },
  loadingCell: { borderRadius: ui.radius.tile, flex: 1 },
  loadingEyebrow: { borderRadius: 4, height: 14, width: 120 },
  loadingHero: {
    aspectRatio: 4 / 5,
    borderRadius: ui.radius.photo,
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
  loadingRow: { borderRadius: ui.radius.tile, height: 96, width: '100%' },
  loadingTitle: { borderRadius: 6, height: 40, width: '70%' },
  // Members are plain rows between hairlines, not a card.
  memberCard: { marginTop: space.xs },
  memberSkeleton: { borderRadius: ui.radius.tile, height: 52, width: '100%' },
  memberName: {
    ...ui.type.bodyStrong,
    color: ui.color.ink,
    flex: 1,
  },
  memberSummary: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    minHeight: 48,
  },
  memberSummaryStack: { alignItems: 'flex-end', flex: 1 },
  memberRow: {
    alignItems: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.sm + 2,
    minHeight: 56,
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
  onboardBody: {
    ...ui.type.body,
    color: ui.color.inkMuted,
    marginTop: space.sm,
  },
  onboardCaption: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
    marginTop: 2,
  },
  onboardHeadline: {
    ...ui.type.largeTitle,
    color: ui.color.ink,
    marginTop: space.lg,
  },
  onboardSkip: { marginTop: space.sm },
  onboardSubmit: { marginTop: space.lg },
  pageLabel: {
    ...ui.type.body,
    color: demoColor.textPrimary,
  },
  pageTitle: {
    ...ui.type.largeTitle,
    color: ui.color.ink,
    marginTop: space.sm,
  },
  dot: { backgroundColor: ui.color.inkSoft, borderRadius: 3, height: 6, width: 6 },
  dotCurrent: { backgroundColor: ui.color.ink, borderRadius: 4, height: 8, width: 8 },
  dotHit: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  // Quiet bar under the pages: dots, then the name of the page they are on.
  dotsBar: {
    alignItems: 'center',
    backgroundColor: ui.color.canvas,
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    paddingBottom: space.xs,
  },
  dotsLabel: { ...ui.type.micro, color: ui.color.inkMuted, marginTop: -6 },
  dotsRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  pagerRoot: { backgroundColor: ui.color.canvas, flex: 1 },
  pagerScroll: { flex: 1 },
  pagerViewport: { flex: 1, overflow: 'hidden' },
  photoPlaceholder: { aspectRatio: 3 / 4, width: '100%' },
  photoPlaceholderFill: { borderRadius: ui.radius.photo, flex: 1 },
  preparing: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.xl,
    minHeight: 48,
  },
  preview: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    alignSelf: 'center',
    borderRadius: ui.radius.photo,
    marginTop: space.md,
    width: '100%',
  },
  readerBack: {
    alignItems: 'center',
    borderRadius: ui.radius.button,
    height: 44,
    justifyContent: 'center',
    marginLeft: -10,
    width: 44,
  },
  // Fixed at the top of the Reader: Back, title, page segments.
  readerBar: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
  readerCanvas: { borderRadius: ui.radius.tile, marginTop: space.md, overflow: 'hidden' },
  readerContent: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: 20,
    paddingTop: space.xs,
    width: '100%',
  },
  readerHead: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingHorizontal: 20,
    paddingTop: space.sm,
    width: '100%',
  },
  readerPageLabel: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
  },
  readerPager: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space.md,
  },
  readerPlaceholder: { backgroundColor: ui.color.skeleton },
  readerScreen: { backgroundColor: ui.color.canvas, flex: 1 },
  readerSegments: { marginTop: space.xs },
  readerTitle: {
    ...ui.type.title,
    color: ui.color.ink,
    flex: 1,
  },
  // A hairline rule between sections, in place of boxed cards.
  rule: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: space.lg,
    paddingTop: space.md,
  },
  quietLine: {
    ...ui.type.body,
    color: ui.color.inkMuted,
    marginTop: space.sm,
  },
  switchCurrent: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  switchName: { ...ui.type.headline, color: ui.color.ink, flex: 1 },
  switchNote: { marginTop: space.lg },
  switchRow: {
    alignItems: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    minHeight: 56,
    paddingVertical: space.xs,
  },
  screenIntro: {
    ...ui.type.body,
    color: ui.color.inkMuted,
    marginTop: space.xs,
  },
  sectionLabel: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
  },
  sectionTitle: {
    ...ui.type.title,
    color: ui.color.ink,
  },
  stack: { gap: space.sm, marginTop: space.md },
  // The Theme as a modest heading once the poster has been used.
  themeHeading: {
    ...ui.type.largeTitle,
    color: ui.color.ink,
    marginTop: 2,
  },
  youBlock: {
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    marginTop: space.md,
    paddingBottom: space.lg,
  },
  youName: {
    ...ui.type.headline,
    color: ui.color.ink,
    flex: 1,
    flexShrink: 1,
  },
  youNote: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
    marginTop: space.sm,
  },
  youRow: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  // A photo tile: the photo alone, the author on a line under it.
  tile: { padding: 4, width: '33.3333%' },
  tileBadge: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderColor: ui.color.surface,
    borderRadius: 13,
    borderWidth: 2,
    height: 26,
    justifyContent: 'center',
    position: 'absolute',
    right: 6,
    top: 6,
    width: 26,
  },
  tileBadgeLabel: {
    ...ui.type.captionStrong,
    color: ui.color.onInk,
  },
  tileCaption: {
    ...ui.type.captionStrong,
    color: ui.color.inkMuted,
    flexShrink: 1,
  },
  tileCaptionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
    marginTop: 6,
    minHeight: 18,
  },
  tileDisabled: { opacity: 0.4 },
  tileLarge: { padding: 0, width: '100%' },
  tileOutline: {
    borderColor: ui.color.ink,
    borderRadius: ui.radius.tile + 3,
    borderWidth: 3,
    bottom: -3,
    left: -3,
    position: 'absolute',
    right: -3,
    top: -3,
  },
  tileOutlineLarge: { borderRadius: ui.radius.photo + 3 },
  tilePhoto: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.tile,
    overflow: 'hidden',
    width: '100%',
  },
  tilePhotoLarge: { borderRadius: ui.radius.photo },
  tilePhotoWrap: { width: '100%' },
  tilePressed: { opacity: 0.88 },
  tileRing: {
    backgroundColor: 'rgba(17, 17, 17, 0.22)',
    borderColor: ui.color.surface,
    borderRadius: 12,
    borderWidth: 2,
    height: 24,
    position: 'absolute',
    right: 6,
    top: 6,
    width: 24,
  },
  tileSelected: {},
  tileSlot: { ...ui.type.captionStrong, color: ui.color.ink },
  // ZINE rows are separated by hairlines.
  zineCard: {
    alignItems: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.md,
    paddingVertical: space.md,
  },
  zineCover: { aspectRatio: 3 / 4, borderRadius: ui.radius.tile, width: 72 },
  zineCoverPlaceholder: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: ui.radius.tile,
    width: 72,
  },
  zineMark: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  zineMarkText: {
    ...ui.type.captionStrong,
    color: ui.color.ink,
  },
  zineMeta: { alignItems: 'center', flexDirection: 'row', gap: space.sm + 2, marginTop: 6 },
  zineMetaText: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
  },
  zineText: { flex: 1 },
  zineTitle: {
    ...ui.type.headline,
    color: ui.color.ink,
  },
});
