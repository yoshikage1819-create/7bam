import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { LayersOverlay } from '../demo/DemoPageCanvas';
import { DemoButton, DemoNotice } from '../demo/demoUi';
import {
  createSamplePhoto,
  isPhotoSourceAvailable,
  pickPhoto,
} from '../demo/photoSource';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { FadeImage, FadeInView, ProgressBar, Skeleton, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import { ReactionRow } from './GroupReactionRow';
import {
  ownReactionOf,
  reactionsOfPost,
  type PostReaction,
  type ReactionEmoji,
} from './groupReactions';
import type { GroupMember, GroupPost, PostLayer } from './groupApiMapping';
import {
  avatarUriOf,
  errorMessage,
  formatMonthDay,
  memberAvatarPaths,
} from './groupLogic';
import type { GroupScreenContext } from './GroupScreens';
import { hasOwnLayer, layersOnPost } from './postLayers';
import type { PageDecorationSnapshot } from '../stickers/stickerSchema';
import {
  buildSlotStrip,
  captionForUpload,
  captionMaxLength,
  describeNextPost,
  formatPostTime,
  hasAnsweredSlot,
  posterTitleSize,
  postKindLabel,
  summarizeSlotProgress,
  todayFeed,
  type SlotStripItem,
} from './groupTodayLogic';
import {
  formatSlotTimeLeft,
  msLeftInThemeSlot,
  themeForSlot,
  themeSlotLabel,
  type ThemeSlot,
} from './groupThemes';
import {
  createUuid,
  ErrorView,
  errorCodeOf,
  LiveStatus,
  LoadingView,
  useLiveData,
  ZoomableAvatar,
} from './groupUi';

const { space } = prototypeTokens;
const refreshIntervalMs = 15_000;

function useMountedRef() {
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  return mountedRef;
}

// Re-read once a minute; the text only changes by the hour or the minute.
function useSlotTimeLeft(timezone: string) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return formatSlotTimeLeft(msLeftInThemeSlot(nowMs, timezone));
}

// ---------------------------------------------------------------------------
// Taking a post back: ask once, then call the API and reload.
// ---------------------------------------------------------------------------

type RemovingPost = { postId: string; working: boolean };

function useRemovePost(api: GroupApi, reload: () => Promise<void>, onRemoved: () => void) {
  const mountedRef = useMountedRef();
  const [removing, setRemoving] = useState<RemovingPost | undefined>();
  const [failure, setFailure] = useState<{ message: string; postId: string } | undefined>();

  const ask = (postId: string) => {
    if (removing?.working) return;
    setFailure(undefined);
    setRemoving({ postId, working: false });
  };
  const cancel = () => {
    if (removing?.working) return;
    setFailure(undefined);
    setRemoving(undefined);
  };
  const confirm = () => {
    if (!removing || removing.working) return;
    const { postId } = removing;
    setRemoving({ postId, working: true });
    setFailure(undefined);
    api.removePost(postId).then(
      async () => {
        if (!mountedRef.current) return;
        onRemoved();
        try {
          await reload();
        } catch {
          // The list refreshes by itself; the post is already gone on the server.
        }
        if (mountedRef.current) setRemoving(undefined);
      },
      (reason: unknown) => {
        if (!mountedRef.current) return;
        setRemoving(undefined);
        setFailure({ message: errorMessage(errorCodeOf(reason), 'remove-post'), postId });
      },
    );
  };
  return { ask, cancel, confirm, error: failure?.message, errorPostId: failure?.postId, removing };
}

type RemoveControl = ReturnType<typeof useRemovePost>;

// What a feed item needs to show and change reactions.
type ReactionControl = {
  busyPostId: string | undefined;
  error: string | undefined;
  errorPostId: string | undefined;
  list: readonly PostReaction[];
  memberId: string;
  members: readonly GroupMember[];
  set: (postId: string, emoji: ReactionEmoji | undefined) => void;
  urls: GroupScreenContext['urls'];
};

// The viewer's own reaction is shown at once and corrected by the next load.
function useReactions(api: GroupApi, memberId: string, reload: () => Promise<void>) {
  const mountedRef = useMountedRef();
  const [pending, setPending] = useState<
    { emoji: ReactionEmoji | undefined; postId: string } | undefined
  >();
  const [failure, setFailure] = useState<{ message: string; postId: string } | undefined>();

  const set = (postId: string, emoji: ReactionEmoji | undefined) => {
    if (pending) return;
    setPending({ emoji, postId });
    setFailure(undefined);
    api
      .setReaction(postId, emoji)
      .then(reload)
      .catch((error: unknown) => {
        if (!mountedRef.current) return;
        setFailure({ message: errorMessage(errorCodeOf(error), 'reaction'), postId });
      })
      .finally(() => {
        if (mountedRef.current) setPending(undefined);
      });
  };

  const apply = (loaded: readonly PostReaction[]): PostReaction[] => {
    if (!pending) return [...loaded];
    const rest = loaded.filter(
      (reaction) => !(reaction.postId === pending.postId && reaction.memberId === memberId),
    );
    return pending.emoji
      ? [...rest, { emoji: pending.emoji, memberId, postId: pending.postId }]
      : rest;
  };

  return { apply, busyPostId: pending?.postId, failure, set };
}

// The quiet control that starts taking a post back.
function RemoveLink({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="この投稿を取り下げる"
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.removeLink}
      testID="group-today-remove"
    >
      <Text style={styles.removeLinkText}>この投稿を取り下げる</Text>
    </Pressable>
  );
}

// The question that replaces the control, in the same place.
function RemoveConfirm({
  onNo,
  onYes,
  working,
}: {
  onNo: () => void;
  onYes: () => void;
  working: boolean;
}) {
  return (
    <View style={styles.confirm} testID="group-today-remove-confirm">
      <Text accessibilityLiveRegion="polite" style={styles.confirmText}>
        この写真を取り下げますか？ みんなの画面から見えなくなります。
      </Text>
      <View style={styles.confirmActions}>
        <View style={styles.confirmAction}>
          <DemoButton
            disabled={working}
            label={working ? '取り下げています' : '取り下げる'}
            onPress={onYes}
            testID="group-today-remove-yes"
            variant="primary"
          />
        </View>
        <View style={styles.confirmAction}>
          <DemoButton
            disabled={working}
            label="やめる"
            onPress={onNo}
            testID="group-today-remove-no"
          />
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Header and slot strip
// ---------------------------------------------------------------------------

function TodayHeader({
  groupName,
  onOpenNotifications,
  unread,
}: {
  groupName: string;
  onOpenNotifications: () => void;
  unread: number;
}) {
  const hasUnread = unread > 0;
  return (
    <View style={styles.header}>
      <Text numberOfLines={1} style={styles.headerGroup}>
        {groupName}
      </Text>
      <Pressable
        accessibilityLabel={hasUnread ? 'お知らせ、未読があります' : 'お知らせ'}
        accessibilityRole="button"
        hitSlop={4}
        onPress={onOpenNotifications}
        style={styles.bell}
        testID="group-today-notifications"
      >
        {hasUnread ? <View style={styles.bellDot} testID="group-today-notifications-dot" /> : null}
        <Text style={[styles.bellText, hasUnread ? styles.bellTextUnread : null]}>お知らせ</Text>
      </Pressable>
    </View>
  );
}

// Three small segments: indicators, not navigation. The current slot has ink
// text and an underline; an answered slot carries a check.
function SlotStrip({ items }: { items: readonly SlotStripItem[] }) {
  return (
    <View style={styles.strip} testID="group-today-slots">
      {items.map((item) => (
        <View
          accessibilityLabel={`${item.label}${item.current ? '、いまのテーマ' : ''}${
            item.answered ? '、投稿ずみ' : ''
          }`}
          accessibilityState={{ selected: item.current }}
          accessible
          key={item.slot}
          style={[styles.slot, item.current ? styles.slotCurrent : null]}
        >
          {item.answered ? (
            <Icon
              color={item.current ? ui.color.ink : ui.color.inkMuted}
              name="check"
              size={14}
              strokeWidth={2.6}
            />
          ) : null}
          <Text style={[styles.slotText, item.current ? styles.slotTextCurrent : null]}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Pieces of the page
// ---------------------------------------------------------------------------

function PhotoBlock({
  label,
  layers,
  url,
}: {
  label: string;
  // Drawn over the photo; empty when there are none or they are hidden.
  layers: readonly PageDecorationSnapshot[];
  url: string | undefined;
}) {
  return (
    <View accessibilityLabel={label} accessibilityRole="image" accessible style={styles.photoFrame}>
      {url ? (
        <FadeImage style={styles.photo} uri={url} />
      ) : (
        <Skeleton style={styles.photo} />
      )}
      {url && layers.length > 0 ? (
        <LayersOverlay layers={layers} testID="group-today-layers" />
      ) : null}
    </View>
  );
}

// Under a post: draw on it, and show or hide everyone's drawings on this screen.
function LayerControls({
  hasLayers,
  hidden,
  mineDrawn,
  onDraw,
  onToggle,
}: {
  hasLayers: boolean;
  hidden: boolean;
  mineDrawn: boolean;
  onDraw: () => void;
  onToggle: () => void;
}) {
  return (
    <View style={styles.layerRow}>
      <Pressable
        accessibilityHint="写真の上に、ペンや文字、Stickerで落書きします。写真はそのままです。"
        accessibilityRole="button"
        hitSlop={6}
        onPress={onDraw}
        style={({ pressed }) => [styles.layerPill, pressed ? styles.pressed : null]}
        testID="group-today-draw"
      >
        <Icon color={ui.color.inkMuted} name="pen" size={16} />
        <Text style={styles.layerPillText}>{mineDrawn ? '落書きを直す' : '落書き'}</Text>
      </Pressable>
      {hasLayers ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: hidden }}
          hitSlop={6}
          onPress={onToggle}
          style={({ pressed }) => [styles.layerPill, pressed ? styles.pressed : null]}
          testID="group-today-layers-toggle"
        >
          <Text style={styles.layerPillText}>{hidden ? '落書きを見る' : '落書きを隠す'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ProgressLine({
  align,
  compact = false,
  label,
  ratio,
}: {
  align: 'center' | 'start';
  compact?: boolean;
  label: string;
  ratio: number;
}) {
  return (
    <View
      style={[
        styles.progress,
        align === 'center' ? styles.progressCenter : null,
        compact ? styles.progressCompact : null,
      ]}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.progressText, align === 'center' ? styles.centerText : null]}
        testID="group-today-progress"
      >
        {label}
      </Text>
      <View style={styles.progressBar}>
        <ProgressBar ratio={ratio} />
      </View>
    </View>
  );
}

// One post of today in the feed: who and when, the photo as it is, what it
// answers, the caption, and the reactions.
function FeedItem({
  avatarUri,
  first,
  layers,
  mine,
  mineDrawn,
  name,
  onDraw,
  post,
  reactions,
  remove,
  timeText,
  url,
}: {
  avatarUri: string | undefined;
  first: boolean;
  // Everyone's layers on this photo, oldest first.
  layers: readonly PageDecorationSnapshot[];
  mine: boolean;
  // The viewer has a layer of their own here.
  mineDrawn: boolean;
  name: string;
  // Undefined when the layers could not be read: drawing waits until they can.
  onDraw: (() => void) | undefined;
  post: GroupPost;
  reactions: ReactionControl | undefined;
  remove: RemoveControl;
  timeText: string;
  url: string | undefined;
}) {
  const asking = mine && remove.removing?.postId === post.id;
  // Only on this screen: the layers stay for everyone else.
  const [hidden, setHidden] = useState(false);
  const shown = hidden ? [] : layers;
  return (
    <View
      style={[styles.feedItem, first ? styles.feedItemFirst : null]}
      testID={mine ? 'group-today-mine' : 'group-today-other-post'}
    >
      <View style={styles.authorRow}>
        <ZoomableAvatar
          name={name}
          seed={post.authorId}
          size={32}
          testID="group-today-avatar"
          uri={avatarUri}
        />
        <Text numberOfLines={1} style={styles.authorName}>
          {name}
        </Text>
        {mine ? <Text style={styles.mineMark}>自分</Text> : null}
        <View style={styles.authorSpacer} />
        {timeText ? <Text style={styles.postTime}>{timeText}</Text> : null}
      </View>
      <PhotoBlock
        label={`${mine ? '自分' : `${name}さん`}の写真${timeText ? `、${timeText}` : ''}、${postKindLabel(post)}${
          post.caption ? `、${post.caption}` : ''
        }${layers.length > 0 ? (hidden ? '、落書きは隠しています' : '、落書きあり') : ''}`}
        layers={shown}
        url={url}
      />
      <Text style={styles.kindLabel}>{postKindLabel(post)}</Text>
      {post.caption ? <Text style={styles.captionText}>{post.caption}</Text> : null}
      <View style={styles.postActions} testID="group-today-post-actions">
        {reactions ? (
          <>
            <ReactionRow
              chips={reactionsOfPost(reactions.list, reactions.members, post.id).map(
                ({ emoji, member }) => ({
                  avatarUri: avatarUriOf(member, reactions.urls),
                  emoji,
                  memberId: member.memberId,
                  name: member.displayName,
                }),
              )}
              disabled={reactions.busyPostId === post.id}
              onSet={(emoji) => reactions.set(post.id, emoji)}
              own={ownReactionOf(reactions.list, post.id, reactions.memberId)}
            />
            {reactions.errorPostId === post.id && reactions.error ? (
              <DemoNotice role="alert" testID="group-reaction-error">
                {reactions.error}
              </DemoNotice>
            ) : null}
          </>
        ) : null}
        {onDraw ? (
          <LayerControls
            hasLayers={layers.length > 0}
            hidden={hidden}
            mineDrawn={mineDrawn}
            onDraw={onDraw}
            onToggle={() => setHidden((value) => !value)}
          />
        ) : null}
      </View>
      {mine ? (
        <>
          {asking && remove.removing ? (
            <RemoveConfirm
              onNo={remove.cancel}
              onYes={remove.confirm}
              working={remove.removing.working}
            />
          ) : (
            <RemoveLink
              disabled={remove.removing?.working === true}
              onPress={() => remove.ask(post.id)}
            />
          )}
          {remove.error && remove.errorPostId === post.id ? (
            <DemoNotice role="alert" testID="group-today-remove-error">
              {remove.error}
            </DemoNotice>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

// All of today's posts of the group, the viewer's own and the others' together,
// newest first.
function TodayFeed({
  feed,
  layers,
  members,
  memberId,
  onOpenLayer,
  reactions,
  remove,
  timezone,
  urls,
}: {
  feed: readonly GroupPost[];
  // Undefined when they could not be read.
  layers: readonly PostLayer[] | undefined;
  members: readonly GroupMember[];
  memberId: string;
  onOpenLayer: (postId: string) => void;
  reactions: ReactionControl | undefined;
  remove: RemoveControl;
  timezone: string;
  urls: GroupScreenContext['urls'];
}) {
  return (
    <View testID="group-today-others">
      {feed.map((item, index) => {
        const author = members.find((member) => member.memberId === item.authorId);
        return (
          <FadeInView delay={Math.min(index * 60, 300)} key={item.id}>
            <FeedItem
              avatarUri={avatarUriOf(author, urls)}
              first={index === 0}
              layers={layers ? layersOnPost(layers, item.id) : []}
              mine={item.authorId === memberId}
              mineDrawn={layers ? hasOwnLayer(layers, item.id, memberId) : false}
              name={author?.displayName ?? 'メンバー'}
              onDraw={layers ? () => onOpenLayer(item.id) : undefined}
              post={item}
              reactions={reactions}
              remove={remove}
              timeText={formatPostTime(item.createdAt, timezone)}
              url={urls[item.objectPath]}
            />
          </FadeInView>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

type PendingPhoto = { postId: string; uri: string };
type PostedNotice = { kind: GroupPost['kind']; slot: ThemeSlot };

export function TodayPage({
  context,
  groupName,
  onOpenGroup,
  onOpenLayer,
  onOpenNotifications,
  timezone,
  unread,
}: {
  context: GroupScreenContext;
  groupName: string;
  onOpenGroup: () => void;
  // Opens the screen for drawing on one post.
  onOpenLayer: (postId: string) => void;
  onOpenNotifications: () => void;
  // The Group's fixed timezone, for the time-left line.
  timezone: string;
  // Unread notifications, for the bell.
  unread: number;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const timeLeft = useSlotTimeLeft(timezone);
  const live = useLiveData(async () => {
    const [clock, posts, members, reactions, layers] = await Promise.all([
      api.getClock(groupId),
      api.listPosts(groupId),
      api.listMembers(groupId),
      // Reactions and drawings are extras: without them the day is still shown.
      api.listReactions(groupId).catch(() => undefined),
      api.listPostLayers(groupId).catch(() => undefined),
    ]);
    // Own posts and the other Members' posts of today are both shown here.
    ensureUrls([
      ...posts.filter((post) => post.localDate === clock.today).map((post) => post.objectPath),
      ...memberAvatarPaths(members),
    ]);
    return { clock, layers, members, posts, reactions };
  }, refreshIntervalMs);

  const mountedRef = useMountedRef();
  const [pending, setPending] = useState<PendingPhoto | undefined>();
  const [caption, setCaption] = useState('');
  const [captionFocused, setCaptionFocused] = useState(false);
  const [status, setStatus] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [message, setMessage] = useState<string | undefined>();
  const [pickFailed, setPickFailed] = useState(false);
  const [lastPosted, setLastPosted] = useState<PostedNotice | undefined>();
  const [showPosts, setShowPosts] = useState(false);
  // A removed post must not leave "投稿しました" behind.
  const remove = useRemovePost(api, live.reload, () => setLastPosted(undefined));
  const reacting = useReactions(api, memberId, live.reload);
  const canPick = isPhotoSourceAvailable();
  const screen = useWindowDimensions();

  const header = (
    <TodayHeader
      groupName={groupName}
      onOpenNotifications={onOpenNotifications}
      unread={unread}
    />
  );

  if (live.status === 'loading') {
    return (
      <View style={styles.root} testID="group-today">
        {header}
        <LoadingView label="今日のテーマを読みこんでいます" testID="group-today-loading" />
      </View>
    );
  }
  if (!live.data) {
    return (
      <View style={styles.root} testID="group-today">
        {header}
        <ErrorView
          message={errorMessage(live.errorCode, 'load')}
          onRetry={live.refresh}
          testID="group-today-error"
        />
      </View>
    );
  }

  const { clock, members, posts } = live.data;
  const reactions: ReactionControl | undefined = live.data.reactions
    ? {
        busyPostId: reacting.busyPostId,
        error: reacting.failure?.message,
        errorPostId: reacting.failure?.postId,
        list: reacting.apply(live.data.reactions),
        memberId,
        members,
        set: reacting.set,
        urls,
      }
    : undefined;
  const { today, slot } = clock;
  const theme = themeForSlot(today, slot);
  const slotLabel = themeSlotLabel(slot);
  const feed = todayFeed(posts, today);
  const answeredNow = hasAnsweredSlot(posts, today, memberId, slot);
  const stripItems = buildSlotStrip(posts, today, memberId, slot);
  const progress = summarizeSlotProgress(posts, members, today, slot);
  const busy = status !== 'idle';
  const soloGroup = members.length === 1;

  const preparePhoto = (uri: string | undefined) => {
    if (!uri) return;
    setPending({ postId: createUuid(), uri });
    setCaption('');
    setMessage(undefined);
    setLastPosted(undefined);
  };

  const choose = () => {
    setStatus('preparing');
    setPickFailed(false);
    pickPhoto().then(
      (uri) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        preparePhoto(uri);
      },
      () => {
        if (!mountedRef.current) return;
        setStatus('idle');
        setPickFailed(true);
      },
    );
  };

  const useSample = () => {
    setPickFailed(false);
    const uri = createSamplePhoto(posts.length + feed.length + today.length);
    if (uri) preparePhoto(uri);
    else setPickFailed(true);
  };

  const post = () => {
    if (!pending || busy) return;
    setStatus('uploading');
    setMessage(undefined);
    // The same post id is sent again on retry, so a retry never makes a second post.
    api.uploadPost(groupId, pending.uri, pending.postId, captionForUpload(caption)).then(
      (created) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        setPending(undefined);
        setCaption('');
        setLastPosted({ kind: created.kind, slot });
        void live.reload();
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        setMessage(errorMessage(errorCodeOf(error), 'post'));
      },
    );
  };

  const chooseControls = (primary: boolean) => (
    <>
      {status === 'preparing' ? (
        <View
          accessibilityLabel="写真を準備しています"
          accessibilityRole="progressbar"
          accessible
          style={styles.preparing}
          testID="group-today-preparing"
        >
          <ActivityIndicator color={ui.color.ink} />
          <Text style={styles.preparingText}>写真を準備しています</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          {canPick ? (
            <DemoButton
              accessibilityHint="この端末の写真をえらぶか、カメラで撮ります。投稿すると、同じグループのメンバーに見えます。"
              icon={primary ? 'camera' : 'plus'}
              label={primary ? '写真をえらぶ・撮る' : 'Otherを追加する'}
              onPress={choose}
              testID="group-today-choose"
              variant={primary ? 'primary' : 'secondary'}
            />
          ) : null}
          <DemoButton
            accessibilityHint="自分の写真のかわりに、絵のサンプルを使って試します。"
            icon="sparkle"
            label="サンプル写真でためす"
            onPress={useSample}
            testID="group-today-sample"
            variant="quiet"
          />
        </View>
      )}
      {pickFailed ? (
        <DemoNotice role="alert" testID="group-today-pick-failed">
          写真を読みこめませんでした。写真は保存されていません。もう一度おためしください。
        </DemoNotice>
      ) : null}
      {!canPick ? <DemoNotice>この環境では写真の選択にまだ対応していません。</DemoNotice> : null}
    </>
  );

  // A group of one: inviting someone is what makes the rest worth doing. One
  // quiet line, because it is the only way a new group gets Members.
  const inviteLine = soloGroup ? (
    <Pressable
      accessibilityRole="button"
      onPress={onOpenGroup}
      style={styles.inviteLine}
      testID="group-today-open-group"
    >
      <Text style={styles.inviteText}>まだ、あなただけのグループです。</Text>
      <Text style={[styles.inviteText, styles.inviteLink]}>友だちを招待する</Text>
    </Pressable>
  ) : null;

  const strip = <SlotStrip items={stripItems} />;
  const liveStatus = <LiveStatus live={live} testID="group-today-live" />;

  // ---- A photo is chosen, not yet posted --------------------------------
  if (pending) {
    // The photo shrinks on a short screen so the caption and both buttons stay in view.
    const previewWidth = Math.max(
      150,
      Math.min(Math.min(screen.width, 520) - 48, (screen.height - 360) * 0.75),
    );
    return (
      <View style={styles.root} testID="group-today">
        {header}
        {strip}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <FadeInView delay={40} style={styles.previewWrap} testID="group-today-preview">
            <FadeImage
              accessibilityLabel="えらんだ写真のプレビュー"
              style={[styles.preview, { width: previewWidth }]}
              uri={pending.uri}
            />
            <TextInput
              accessibilityLabel="写真にそえるひとこと"
              editable={!busy}
              maxLength={captionMaxLength}
              onBlur={() => setCaptionFocused(false)}
              onChangeText={setCaption}
              onFocus={() => setCaptionFocused(true)}
              onSubmitEditing={post}
              placeholder="ひとこと（なくても大丈夫）"
              placeholderTextColor={ui.color.inkSoft}
              returnKeyType="done"
              style={[styles.captionInput, captionFocused ? styles.captionInputFocused : null]}
              testID="group-today-caption"
              value={caption}
            />
            <Text style={styles.nextKind}>{describeNextPost(slot, theme.title, answeredNow)}</Text>
            {message ? (
              <DemoNotice role="alert" testID="group-today-failed">
                {message}
              </DemoNotice>
            ) : null}
            <View style={styles.previewActions}>
              <View style={styles.previewAction}>
                <DemoButton
                  disabled={busy}
                  icon="check"
                  label={busy ? '投稿しています' : message ? 'もう一度投稿する' : '投稿する'}
                  onPress={post}
                  testID="group-today-post"
                  variant="primary"
                />
              </View>
              <View style={styles.previewAction}>
                <DemoButton
                  disabled={busy}
                  label="えらびなおす"
                  onPress={() => {
                    setPending(undefined);
                    setCaption('');
                    setMessage(undefined);
                  }}
                  testID="group-today-discard"
                />
              </View>
            </View>
          </FadeInView>
        </ScrollView>
      </View>
    );
  }

  // ---- The current Theme is answered: today so far ----------------------
  if (answeredNow) {
    const notice = lastPosted && lastPosted.slot === slot ? lastPosted.kind : undefined;
    return (
      <View style={styles.root} testID="group-today">
        {header}
        {strip}
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <FadeInView delay={40}>
            {notice ? (
              <View style={styles.postedNotice}>
                <DemoNotice testID="group-today-posted">
                  {notice === 'theme' ? 'テーマに投稿しました。' : 'Otherとして投稿しました。'}
                </DemoNotice>
              </View>
            ) : null}
            <Text
              accessibilityRole="header"
              style={styles.feedHeader}
              testID="group-today-feed-header"
            >
              {formatMonthDay(today)}・{slotLabel}のテーマ{'　'}
              <Text style={styles.feedHeaderTitle}>{theme.title}</Text>
            </Text>
            <ProgressLine align="start" compact label={progress.label} ratio={progress.ratio} />
          </FadeInView>
          <TodayFeed
            feed={feed}
            layers={live.data.layers}
            memberId={memberId}
            members={members}
            onOpenLayer={onOpenLayer}
            reactions={reactions}
            remove={remove}
            timezone={timezone}
            urls={urls}
          />
          <View style={styles.entries}>
            {chooseControls(false)}
            {posts.length > 0 ? (
              <DemoButton
                icon="book"
                label="写真からZINEを作る"
                onPress={onOpenGroup}
                testID="group-today-open-photos"
                variant="quiet"
              />
            ) : null}
            {inviteLine}
          </View>
          {liveStatus}
        </ScrollView>
      </View>
    );
  }

  // ---- The poster for the current Theme ---------------------------------
  const titleType = ui.type[posterTitleSize(theme.title)];
  return (
    <View style={styles.root} testID="group-today">
      {header}
      {strip}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, styles.posterContent]}
        keyboardShouldPersistTaps="handled"
      >
        <FadeInView delay={40} style={styles.poster}>
          <Text style={[styles.posterDate, styles.centerText]}>
            {formatMonthDay(today)}・{slotLabel}のテーマ
          </Text>
          <Text accessibilityRole="header" style={[styles.posterTitle, titleType]}>
            {theme.title}
          </Text>
          <Text style={[styles.posterBody, styles.centerText]}>{theme.description}</Text>
          {timeLeft ? (
            <Text style={[styles.timeLeft, styles.centerText]} testID="group-today-time-left">
              {timeLeft}
            </Text>
          ) : null}
          <View style={styles.posterActions}>{chooseControls(true)}</View>
          <ProgressLine align="center" label={progress.label} ratio={progress.ratio} />
          {inviteLine}
          {feed.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showPosts }}
              onPress={() => setShowPosts((open) => !open)}
              style={styles.showPosts}
              testID="group-today-show-posts"
            >
              <Text style={styles.showPostsText}>
                {showPosts ? '今日の投稿をとじる' : '今日の投稿を見る'}
              </Text>
            </Pressable>
          ) : null}
        </FadeInView>
        {showPosts && feed.length > 0 ? (
          <View style={styles.revealed}>
            <TodayFeed
              feed={feed}
              layers={live.data.layers}
              memberId={memberId}
              members={members}
              onOpenLayer={onOpenLayer}
              reactions={reactions}
              remove={remove}
              timezone={timezone}
              urls={urls}
            />
          </View>
        ) : null}
        {liveStatus}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { alignSelf: 'stretch', gap: space.xs },
  authorName: { ...ui.type.bodyStrong, color: ui.color.ink, flexShrink: 1 },
  authorRow: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  authorSpacer: { flexGrow: 1 },
  bell: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
    paddingLeft: space.sm,
  },
  bellDot: { backgroundColor: ui.color.ink, borderRadius: 4, height: 8, width: 8 },
  bellText: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  bellTextUnread: { color: ui.color.ink },
  captionInput: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 12,
    borderWidth: 1,
    color: ui.color.ink,
    fontSize: 16, // 16px minimum: iOS Safari zooms the page into smaller inputs.
    lineHeight: 22,
    marginTop: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    width: '100%',
  },
  captionInputFocused: { borderColor: ui.color.ink },
  captionText: { ...ui.type.body, color: ui.color.ink, marginTop: 2 },
  centerText: { textAlign: 'center' },
  confirm: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: space.sm,
    paddingTop: space.sm + 2,
  },
  confirmAction: { flexGrow: 1, flexShrink: 1, minWidth: 140 },
  confirmActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  confirmText: { ...ui.type.body, color: ui.color.ink },
  entries: { gap: space.xs, marginTop: space.md },
  feedHeader: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  feedHeaderTitle: { ...ui.type.captionStrong, color: ui.color.ink },
  feedItem: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: space.lg,
    paddingTop: space.lg,
  },
  feedItemFirst: { borderTopWidth: 0, paddingTop: 0 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingLeft: space.md + 4,
    paddingRight: space.sm,
  },
  headerGroup: { ...ui.type.captionStrong, color: ui.color.inkMuted, flex: 1, flexShrink: 1 },
  inviteLine: {
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'center',
    marginTop: space.xs,
    minHeight: 44,
    paddingHorizontal: space.sm,
  },
  inviteLink: { ...ui.type.captionStrong, color: ui.color.ink, textDecorationLine: 'underline' },
  inviteText: { ...ui.type.caption, color: ui.color.inkMuted, textAlign: 'center' },
  kindLabel: { ...ui.type.captionStrong, color: ui.color.inkMuted, marginTop: space.sm },
  mineMark: { ...ui.type.caption, color: ui.color.inkMuted },
  nextKind: { ...ui.type.caption, color: ui.color.inkMuted, marginTop: space.sm + 2, textAlign: 'center' },
  layerPill: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    height: 32,
    paddingHorizontal: 10,
  },
  layerPillText: { color: ui.color.inkMuted, ...ui.type.caption },
  layerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
    width: '100%',
  },
  // Clips the drawings to the photo's rounded corners.
  photoFrame: { borderRadius: ui.radius.photo, overflow: 'hidden' },
  pressed: { opacity: 0.6 },
  poster: { alignItems: 'center', alignSelf: 'stretch' },
  posterActions: { alignSelf: 'stretch', marginTop: space.md + 4 },
  posterBody: { ...ui.type.body, color: ui.color.inkMuted, marginTop: space.sm },
  posterContent: { flexGrow: 1, justifyContent: 'center' },
  posterDate: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  posterTitle: { color: ui.color.ink, marginTop: space.sm, textAlign: 'center' },
  postActions: { gap: space.xs, marginTop: space.sm },
  postedNotice: { marginBottom: space.md },
  postTime: { ...ui.type.caption, color: ui.color.inkMuted },
  preparing: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    minHeight: 48,
  },
  preparingText: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  preview: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
  },
  previewAction: { flex: 1 },
  previewActions: { alignSelf: 'stretch', flexDirection: 'row', gap: space.sm, marginTop: space.sm + 2 },
  previewWrap: { alignItems: 'center', alignSelf: 'stretch', paddingTop: space.xs },
  progress: { alignSelf: 'stretch', marginTop: space.md },
  progressBar: { marginTop: 6, width: 120 },
  progressCompact: { marginTop: space.xs },
  progressCenter: { alignItems: 'center' },
  progressText: { ...ui.type.caption, color: ui.color.inkMuted },
  removeLink: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  removeLinkText: { ...ui.type.captionStrong, color: ui.color.inkMuted, textDecorationLine: 'underline' },
  revealed: { alignSelf: 'stretch', marginTop: space.md },
  root: { backgroundColor: ui.color.canvas, flex: 1 },
  scrollContent: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    width: '100%',
  },
  showPosts: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: space.md },
  showPostsText: { ...ui.type.captionStrong, color: ui.color.ink, textDecorationLine: 'underline' },
  slot: {
    alignItems: 'center',
    borderBottomColor: 'transparent',
    borderBottomWidth: 2,
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    minHeight: 36,
  },
  slotCurrent: { borderBottomColor: ui.color.ink },
  slotText: { ...ui.type.captionStrong, color: ui.color.inkSoft },
  slotTextCurrent: { color: ui.color.ink, fontWeight: '800' },
  strip: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md + 4 },
  timeLeft: { ...ui.type.captionStrong, color: ui.color.inkMuted, marginTop: space.sm + 2 },
});
