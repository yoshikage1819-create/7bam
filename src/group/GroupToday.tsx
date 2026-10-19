import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LayersOverlay } from '../demo/DemoPageCanvas';
import { DemoButton, DemoNotice } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { AvatarStack, FadeImage, FadeInView, Skeleton, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import { ReactionRow, type ReactionChip } from './GroupReactionRow';
import {
  ownReactionOf,
  reactionsOfPost,
  type PostReaction,
  type ReactionEmoji,
} from './groupReactions';
import type { GroupMember, GroupPost, GroupSummary, PostLayer } from './groupApiMapping';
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
  feedOf,
  formatPostTime,
  hasAnsweredSlot,
  mergeSamePhotos,
  postKindLabel,
  startsNewDay,
} from './groupTodayLogic';
import {
  formatSlotTimeLeft,
  msLeftInThemeSlot,
  themeForSlot,
  themeSlotLabel,
  type ThemeSlot,
} from './groupThemes';
import {
  ErrorView,
  errorCodeOf,
  LiveStatus,
  LoadingView,
  useLiveData,
  ZoomableAvatar,
} from './groupUi';

const { space } = prototypeTokens;
const refreshIntervalMs = 15_000;
// Posts shown at first, and added by each "もっと見る".
const feedPageSize = 20;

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

// A feed entry is keyed by its face post; the action covers every copy.
type RemovingPost = { key: string; postIds: readonly string[]; working: boolean };

function useRemovePost(api: GroupApi, reload: () => Promise<void>, onRemoved: () => void) {
  const mountedRef = useMountedRef();
  const [removing, setRemoving] = useState<RemovingPost | undefined>();
  const [failure, setFailure] = useState<{ key: string; message: string } | undefined>();

  const ask = (key: string, postIds: readonly string[]) => {
    if (removing?.working) return;
    setFailure(undefined);
    setRemoving({ key, postIds, working: false });
  };
  const cancel = () => {
    if (removing?.working) return;
    setFailure(undefined);
    setRemoving(undefined);
  };
  const confirm = () => {
    if (!removing || removing.working) return;
    const { key, postIds } = removing;
    setRemoving({ key, postIds, working: true });
    setFailure(undefined);
    // One Group after another; a copy that is already gone is skipped by the
    // reload, and a refusal stops here with the rest still shown.
    postIds
      .reduce<Promise<void>>((done, postId) => done.then(() => api.removePost(postId)), Promise.resolve())
      .then(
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
          setFailure({ key, message: errorMessage(errorCodeOf(reason), 'remove-post') });
          void reload().catch(() => undefined);
        },
      );
  };
  return { ask, cancel, confirm, error: failure?.message, errorKey: failure?.key, removing };
}

type RemoveControl = ReturnType<typeof useRemovePost>;

// What a feed item needs to show and change reactions.
type ReactionControl = {
  busyKey: string | undefined;
  error: string | undefined;
  errorKey: string | undefined;
  list: readonly PostReaction[];
  memberId: string;
  membersOf: (groupId: string) => readonly GroupMember[];
  set: (key: string, postIds: readonly string[], emoji: ReactionEmoji | undefined) => void;
  urls: GroupScreenContext['urls'];
};

// The viewer's own reaction is shown at once and corrected by the next load.
// A photo posted to several Groups gets the same reaction in each of them.
function useReactions(api: GroupApi, memberId: string, reload: () => Promise<void>) {
  const mountedRef = useMountedRef();
  const [pending, setPending] = useState<
    { emoji: ReactionEmoji | undefined; key: string; postIds: readonly string[] } | undefined
  >();
  const [failure, setFailure] = useState<{ key: string; message: string } | undefined>();

  const set = (key: string, postIds: readonly string[], emoji: ReactionEmoji | undefined) => {
    if (pending) return;
    setPending({ emoji, key, postIds });
    setFailure(undefined);
    Promise.all(postIds.map((postId) => api.setReaction(postId, emoji)))
      .then(reload)
      .catch((error: unknown) => {
        if (!mountedRef.current) return;
        setFailure({ key, message: errorMessage(errorCodeOf(error), 'reaction') });
        void reload().catch(() => undefined);
      })
      .finally(() => {
        if (mountedRef.current) setPending(undefined);
      });
  };

  const apply = (loaded: readonly PostReaction[]): PostReaction[] => {
    if (!pending) return [...loaded];
    const rest = loaded.filter(
      (reaction) => !(pending.postIds.includes(reaction.postId) && reaction.memberId === memberId),
    );
    const { emoji } = pending;
    return emoji
      ? [...rest, ...pending.postIds.map((postId) => ({ emoji, memberId, postId }))]
      : rest;
  };

  return { apply, busyKey: pending?.key, failure, set };
}

// Everyone's reactions on every copy of a photo; a Member who reacted in two
// Groups is shown once, with the first copy's reaction.
function reactionsOfEntry(control: ReactionControl, copies: readonly GroupPost[]) {
  const seen = new Set<string>();
  const chips: ReactionChip[] = [];
  for (const copy of copies) {
    for (const { emoji, member } of reactionsOfPost(
      control.list,
      control.membersOf(copy.groupId),
      copy.id,
    )) {
      if (seen.has(member.memberId)) continue;
      seen.add(member.memberId);
      chips.push({
        avatarUri: avatarUriOf(member, control.urls),
        emoji,
        memberId: member.memberId,
        name: member.displayName,
      });
    }
  }
  return chips;
}

function ownReactionOfEntry(control: ReactionControl, copies: readonly GroupPost[]) {
  for (const copy of copies) {
    const own = ownReactionOf(control.list, copy.id, control.memberId);
    if (own) return own;
  }
  return undefined;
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
  groupCount,
  onNo,
  onYes,
  working,
}: {
  // The Groups the photo was posted to.
  groupCount: number;
  onNo: () => void;
  onYes: () => void;
  working: boolean;
}) {
  return (
    <View style={styles.confirm} testID="group-today-remove-confirm">
      <Text accessibilityLiveRegion="polite" style={styles.confirmText}>
        {groupCount > 1
          ? `この写真を取り下げますか？ ${groupCount}つのグループの、みんなの画面から見えなくなります。`
          : 'この写真を取り下げますか？ みんなの画面から見えなくなります。'}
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
// Header and the current Theme
// ---------------------------------------------------------------------------

function FeedHeader({
  messagesUnread,
  onOpenMessages,
  onOpenNotifications,
  unread,
}: {
  messagesUnread: boolean;
  onOpenMessages: () => void;
  onOpenNotifications: () => void;
  unread: number;
}) {
  const hasUnread = unread > 0;
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.headerTitle}>
        フィード
      </Text>
      <Pressable
        accessibilityLabel={messagesUnread ? 'メッセージ、未読があります' : 'メッセージ'}
        accessibilityRole="button"
        hitSlop={4}
        onPress={onOpenMessages}
        style={styles.bell}
        testID="group-feed-messages"
      >
        {messagesUnread ? <View style={styles.bellDot} testID="group-feed-messages-dot" /> : null}
        <Text style={[styles.bellText, messagesUnread ? styles.bellTextUnread : null]}>メッセージ</Text>
      </Pressable>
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

// The Theme of now, small, above the photos. Taking a photo is the Camera's job.
function ThemeBanner({
  answered,
  onOpenCamera,
  slot,
  timeLeft,
  title,
}: {
  answered: boolean;
  onOpenCamera: () => void;
  slot: ThemeSlot;
  timeLeft: string | undefined;
  title: string;
}) {
  return (
    <View style={styles.banner} testID="group-feed-theme">
      <View style={styles.bannerText}>
        <Text style={styles.bannerLabel}>
          {themeSlotLabel(slot)}のテーマ{answered ? '・投稿ずみ' : ''}
        </Text>
        <Text numberOfLines={2} style={styles.bannerTitle}>
          {title}
        </Text>
        {timeLeft ? (
          <Text style={styles.bannerTime} testID="group-today-time-left">
            {timeLeft}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityHint="カメラをひらきます。端末の写真もえらべます。"
        accessibilityLabel={answered ? 'もう一枚撮る' : '撮る・えらぶ'}
        accessibilityRole="button"
        onPress={onOpenCamera}
        style={({ pressed }) => [styles.bannerButton, pressed ? styles.pressed : null]}
        testID="group-feed-open-camera"
      >
        <Icon color={ui.color.canvas} name="camera" size={18} />
        <Text style={styles.bannerButtonText}>{answered ? 'もう一枚' : '撮る'}</Text>
      </Pressable>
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
  onReply,
  onToggle,
}: {
  hasLayers: boolean;
  hidden: boolean;
  mineDrawn: boolean;
  // Undefined when drawing waits for the layers.
  onDraw: (() => void) | undefined;
  // Undefined on the viewer's own photo.
  onReply: (() => void) | undefined;
  onToggle: () => void;
}) {
  return (
    <View style={styles.layerRow}>
      {onReply ? (
        <Pressable
          accessibilityHint="撮った人と2人だけで話します。この写真が会話に付きます。"
          accessibilityRole="button"
          onPress={onReply}
          style={({ pressed }) => [styles.layerTarget, pressed ? styles.pressed : null]}
          testID="group-today-reply"
        >
          <View style={styles.layerPill}>
            <Icon color={ui.color.inkMuted} name="chat" size={16} />
            <Text style={styles.layerPillText}>返信</Text>
          </View>
        </Pressable>
      ) : null}
      {onDraw ? (
        <Pressable
          accessibilityHint="写真の上に、ペンや文字、Stickerで落書きします。写真はそのままです。"
          accessibilityRole="button"
          onPress={onDraw}
          style={({ pressed }) => [styles.layerTarget, pressed ? styles.pressed : null]}
          testID="group-today-draw"
        >
          <View style={styles.layerPill}>
            <Icon color={ui.color.inkMuted} name="pen" size={16} />
            <Text style={styles.layerPillText}>{mineDrawn ? '落書きを直す' : '落書き'}</Text>
          </View>
        </Pressable>
      ) : null}
      {onDraw && hasLayers ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: hidden }}
          onPress={onToggle}
          style={({ pressed }) => [styles.layerTarget, pressed ? styles.pressed : null]}
          testID="group-today-layers-toggle"
        >
          <View style={styles.layerPill}>
            <Text style={styles.layerPillText}>{hidden ? '落書きを見る' : '落書きを隠す'}</Text>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

type GroupMark = { id: string; name: string; uri: string | undefined };

// The icons of the Groups a photo was posted to, overlapping when there are several.
function GroupMarks({ groups }: { groups: readonly GroupMark[] }) {
  return (
    <View
      accessibilityLabel={`${groups.map((group) => group.name).join('、')}に投稿`}
      accessible
      style={styles.groupMarks}
      testID="group-feed-groups"
    >
      <AvatarStack members={groups} size={22} />
    </View>
  );
}

// One photo in the Feed: who, where and when, the photo as it is, what it
// answers, the caption, and the reactions. A photo posted to several Groups
// is one item; its reactions and drawings are those of every copy.
function FeedItem({
  avatarUri,
  copies,
  first,
  groups,
  layers,
  mine,
  mineDrawn,
  name,
  onDraw,
  onReply,
  post,
  reactions,
  remove,
  timeText,
  url,
}: {
  avatarUri: string | undefined;
  // The post in each Group, the face first.
  copies: readonly GroupPost[];
  first: boolean;
  // Shown when the viewer is in more than one Group.
  groups: readonly GroupMark[] | undefined;
  // Everyone's layers on this photo, oldest first.
  layers: readonly PageDecorationSnapshot[];
  mine: boolean;
  // The viewer has a layer of their own here.
  mineDrawn: boolean;
  name: string;
  // Undefined when the layers could not be read: drawing waits until they can.
  onDraw: (() => void) | undefined;
  // Undefined on the viewer's own photo.
  onReply: (() => void) | undefined;
  // The face: the copy posted first.
  post: GroupPost;
  reactions: ReactionControl | undefined;
  remove: RemoveControl;
  timeText: string;
  url: string | undefined;
}) {
  const asking = mine && remove.removing?.key === post.id;
  // Only on this screen: the layers stay for everyone else.
  const [hidden, setHidden] = useState(false);
  const shown = hidden ? [] : layers;
  const copyIds = copies.map((copy) => copy.id);
  const groupCount = new Set(copies.map((copy) => copy.groupId)).size;
  const where = [groups?.map((group) => group.name).join('と'), timeText]
    .filter(Boolean)
    .join('・');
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
        {groups && groups.length > 0 ? <GroupMarks groups={groups} /> : null}
        <Text numberOfLines={1} style={styles.postTime} testID="group-feed-time">
          {timeText}
        </Text>
      </View>
      <PhotoBlock
        label={`${mine ? '自分' : `${name}さん`}の写真${where ? `、${where}` : ''}、${postKindLabel(post)}${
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
              chips={reactionsOfEntry(reactions, copies)}
              disabled={reactions.busyKey === post.id}
              onSet={(emoji) => reactions.set(post.id, copyIds, emoji)}
              own={ownReactionOfEntry(reactions, copies)}
            />
            {reactions.errorKey === post.id && reactions.error ? (
              <DemoNotice role="alert" testID="group-reaction-error">
                {reactions.error}
              </DemoNotice>
            ) : null}
          </>
        ) : null}
        {onDraw || onReply ? (
          <LayerControls
            hasLayers={layers.length > 0}
            hidden={hidden}
            mineDrawn={mineDrawn}
            onDraw={onDraw}
            onReply={onReply}
            onToggle={() => setHidden((value) => !value)}
          />
        ) : null}
      </View>
      {mine ? (
        <>
          {asking && remove.removing ? (
            <RemoveConfirm
              groupCount={groupCount}
              onNo={remove.cancel}
              onYes={remove.confirm}
              working={remove.removing.working}
            />
          ) : (
            <RemoveLink
              disabled={remove.removing?.working === true}
              onPress={() => remove.ask(post.id, copyIds)}
            />
          )}
          {remove.error && remove.errorKey === post.id ? (
            <DemoNotice role="alert" testID="group-today-remove-error">
              {remove.error}
            </DemoNotice>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

// What one Group adds to the Feed. Reactions and drawings are extras: without
// them the photos are still shown.
type GroupFeedData = {
  group: GroupSummary;
  layers: PostLayer[] | undefined;
  members: GroupMember[];
  posts: GroupPost[];
  reactions: PostReaction[] | undefined;
};

async function loadGroupFeed(api: GroupApi, group: GroupSummary): Promise<GroupFeedData> {
  const [posts, members, reactions, layers] = await Promise.all([
    api.listPosts(group.id),
    api.listMembers(group.id),
    api.listReactions(group.id).catch(() => undefined),
    api.listPostLayers(group.id).catch(() => undefined),
  ]);
  return { group, layers, members, posts, reactions };
}

export function FeedPage({
  context,
  groups,
  messagesUnread,
  onOpenCamera,
  onOpenGroup,
  onOpenLayer,
  onOpenMessages,
  onOpenNotifications,
  onReply,
  timezone,
  unread,
}: {
  context: GroupScreenContext;
  // Every Group the viewer is in: the Feed shows the photos of all of them.
  groups: readonly GroupSummary[];
  onOpenCamera: () => void;
  onOpenGroup: () => void;
  // Opens the screen for drawing on one post of one Group.
  onOpenLayer: (postId: string, groupId: string) => void;
  // Something in the messages the viewer has not opened.
  messagesUnread: boolean;
  onOpenMessages: () => void;
  onOpenNotifications: () => void;
  // Opens a conversation with the author of a post, about that post.
  onReply: (author: { avatarPath?: string; id: string; name: string }, post: GroupPost) => void;
  // The timezone of the Group on screen, for the current Theme.
  timezone: string;
  // Unread notifications, for the bell.
  unread: number;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const timeLeft = useSlotTimeLeft(timezone);
  const [shown, setShown] = useState(feedPageSize);
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });
  // Photo fingerprints by Storage path; null when Storage gave none. A stored
  // photo never changes, so each Group is listed again only for new posts.
  const fingerprintsRef = useRef(new Map<string, string | null>());
  const live = useLiveData(async () => {
    let firstFailure: unknown;
    const [clock, loaded] = await Promise.all([
      api.getClock(groupId),
      Promise.all(
        groups.map((group) =>
          loadGroupFeed(api, group).catch((error: unknown) => {
            firstFailure ??= error;
            return undefined;
          }),
        ),
      ),
    ]);
    const perGroup = loaded.filter((item): item is GroupFeedData => item !== undefined);
    // Nothing could be read: an error, not an empty Feed.
    if (perGroup.length === 0 && firstFailure !== undefined) throw firstFailure;
    const known = fingerprintsRef.current;
    // Only with more than one Group can a photo be posted twice. Without
    // fingerprints nothing is folded: the photos are still all shown.
    if (perGroup.length > 1) {
      await Promise.all(
        perGroup
          .filter((item) => item.posts.some((post) => !known.has(post.objectPath)))
          .map((item) =>
            api.listPhotoFingerprints(item.group.id).then(
              (found) => {
                for (const post of item.posts) {
                  known.set(post.objectPath, found[post.objectPath] ?? null);
                }
              },
              () => undefined,
            ),
          ),
      );
    }
    const feed = feedOf(perGroup.flatMap((item) => item.posts));
    const entries = mergeSamePhotos(
      feed,
      (post) => known.get(post.objectPath) ?? undefined,
    );
    ensureUrls([
      ...entries.slice(0, shownRef.current).map((entry) => entry.post.objectPath),
      ...perGroup.flatMap((item) => memberAvatarPaths(item.members)),
      ...perGroup.flatMap((item) => (item.group.iconPath ? [item.group.iconPath] : [])),
    ]);
    return { clock, entries, feed, missing: loaded.length - perGroup.length, perGroup };
  }, refreshIntervalMs);

  const remove = useRemovePost(api, live.reload, () => undefined);
  const reacting = useReactions(api, memberId, live.reload);

  const header = (
    <FeedHeader
      messagesUnread={messagesUnread}
      onOpenMessages={onOpenMessages}
      onOpenNotifications={onOpenNotifications}
      unread={unread}
    />
  );

  if (live.status === 'loading') {
    return (
      <View style={styles.root} testID="group-today">
        {header}
        <LoadingView label="写真を読みこんでいます" testID="group-today-loading" />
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

  const { clock, entries, feed, missing, perGroup } = live.data;
  const { today, slot } = clock;
  const theme = themeForSlot(today, slot);
  const byGroup = new Map(perGroup.map((item) => [item.group.id, item]));
  const allReactions = perGroup.flatMap((item) => item.reactions ?? []);
  const reactionList = reacting.apply(allReactions);
  const answered = hasAnsweredSlot(feed, today, memberId, slot);
  const manyGroups = groups.length > 1;
  const visible = entries.slice(0, shown);
  const visibleFaces = visible.map((entry) => entry.post);
  const soloGroup = byGroup.get(groupId)?.members.length === 1;
  const membersOf = (id: string) => byGroup.get(id)?.members ?? [];

  const showMore = () => {
    const next = shown + feedPageSize;
    setShown(next);
    ensureUrls(entries.slice(shown, next).map((entry) => entry.post.objectPath));
  };

  return (
    <View style={styles.root} testID="group-today">
      {header}
      <ScrollView contentContainerStyle={styles.scrollContent} testID="group-feed">
        <ThemeBanner
          answered={answered}
          onOpenCamera={onOpenCamera}
          slot={slot}
          timeLeft={timeLeft}
          title={theme.title}
        />
        {soloGroup ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenGroup}
            style={styles.inviteLine}
            testID="group-today-open-group"
          >
            <Text style={styles.inviteText}>まだ、あなただけのグループです。</Text>
            <Text style={[styles.inviteText, styles.inviteLink]}>友だちを招待する</Text>
          </Pressable>
        ) : null}
        {missing > 0 ? (
          <DemoNotice testID="group-feed-partial">
            読みこめなかったグループがあります。下の「更新」で、もう一度ためせます。
          </DemoNotice>
        ) : null}
        {entries.length === 0 ? (
          <View style={styles.empty} testID="group-feed-empty">
            <Text style={styles.emptyText}>
              まだ写真がありません。カメラで最初の一枚を撮ってみましょう。
            </Text>
          </View>
        ) : (
          <View testID="group-today-others">
            {visible.map(({ copies, post: item }, index) => {
              const data = byGroup.get(item.groupId);
              const members = data?.members ?? [];
              const author = members.find((member) => member.memberId === item.authorId);
              const layers = data?.layers;
              // Reactions are shown only when every copy's could be read.
              const reactions: ReactionControl | undefined = copies.every(
                (copy) => byGroup.get(copy.groupId)?.reactions,
              )
                ? {
                    busyKey: reacting.busyKey,
                    error: reacting.failure?.message,
                    errorKey: reacting.failure?.key,
                    list: reactionList,
                    memberId,
                    membersOf,
                    set: reacting.set,
                    urls,
                  }
                : undefined;
              const copyLayers = copies.flatMap((copy) => {
                const list = byGroup.get(copy.groupId)?.layers;
                return list ? layersOnPost(list, copy.id) : [];
              });
              const marks = manyGroups
                ? [...new Set(copies.map((copy) => copy.groupId))].flatMap((id) => {
                    const group = byGroup.get(id)?.group;
                    return group
                      ? [
                          {
                            id: group.id,
                            name: group.name,
                            uri: group.iconPath ? urls[group.iconPath] : undefined,
                          },
                        ]
                      : [];
                  })
                : undefined;
              const newDay = startsNewDay(visibleFaces, index);
              return (
                <FadeInView delay={Math.min(index * 40, 160)} key={item.id}>
                  {newDay ? (
                    <Text
                      accessibilityRole="header"
                      style={[styles.dayLine, index === 0 ? styles.dayLineFirst : null]}
                      testID="group-feed-day"
                    >
                      {item.localDate === today
                        ? `今日・${formatMonthDay(item.localDate)}`
                        : formatMonthDay(item.localDate)}
                    </Text>
                  ) : null}
                  <FeedItem
                    avatarUri={avatarUriOf(author, urls)}
                    copies={copies}
                    first={newDay}
                    groups={marks}
                    layers={copyLayers}
                    mine={item.authorId === memberId}
                    mineDrawn={layers ? hasOwnLayer(layers, item.id, memberId) : false}
                    name={author?.displayName ?? 'メンバー'}
                    onDraw={layers ? () => onOpenLayer(item.id, item.groupId) : undefined}
                    onReply={
                      item.authorId === memberId
                        ? undefined
                        : () =>
                            onReply(
                              {
                                id: item.authorId,
                                name: author?.displayName ?? 'メンバー',
                                ...(author?.avatarPath ? { avatarPath: author.avatarPath } : {}),
                              },
                              item,
                            )
                    }
                    post={item}
                    reactions={reactions}
                    remove={remove}
                    timeText={formatPostTime(item.createdAt, data?.group.timezone ?? timezone)}
                    url={urls[item.objectPath]}
                  />
                </FadeInView>
              );
            })}
          </View>
        )}
        {entries.length > shown ? (
          <View style={styles.more}>
            <DemoButton
              label="もっと見る"
              onPress={showMore}
              testID="group-feed-more"
              variant="secondary"
            />
          </View>
        ) : null}
        <LiveStatus live={live} testID="group-today-live" />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  authorName: { ...ui.type.bodyStrong, color: ui.color.ink, flexShrink: 1 },
  authorRow: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  authorSpacer: { flexGrow: 1 },
  banner: {
    alignItems: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.md,
    paddingBottom: space.md,
  },
  bannerButton: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderRadius: 24,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: space.md,
  },
  bannerButtonText: { ...ui.type.bodyStrong, color: ui.color.canvas },
  bannerLabel: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  bannerText: { flex: 1, minWidth: 0 },
  bannerTime: { ...ui.type.caption, color: ui.color.inkMuted, marginTop: 2 },
  bannerTitle: { ...ui.type.title, color: ui.color.ink, marginTop: 2 },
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
  captionText: { ...ui.type.body, color: ui.color.ink, marginTop: 2 },
  confirm: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: space.sm,
    paddingTop: space.sm + 2,
  },
  confirmAction: { flexGrow: 1, flexShrink: 1, minWidth: 140 },
  confirmActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  confirmText: { ...ui.type.body, color: ui.color.ink },
  dayLine: { ...ui.type.captionStrong, color: ui.color.inkMuted, marginTop: space.xl },
  dayLineFirst: { marginTop: space.lg },
  empty: { paddingVertical: space.xl },
  emptyText: { ...ui.type.body, color: ui.color.inkMuted, textAlign: 'center' },
  feedItem: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: space.lg,
    paddingTop: space.lg,
  },
  feedItemFirst: { borderTopWidth: 0, marginTop: space.sm, paddingTop: 0 },
  groupMarks: { flexShrink: 0 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingLeft: space.md + 4,
    paddingRight: space.sm,
  },
  headerTitle: { ...ui.type.bodyStrong, color: ui.color.ink, flex: 1, flexShrink: 1 },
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
  // A 44 pt target around the 32 pt pill: the web has no hitSlop.
  layerTarget: { justifyContent: 'center', minHeight: 44 },
  mineMark: { ...ui.type.caption, color: ui.color.inkMuted },
  more: { marginTop: space.lg },
  photo: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
    width: '100%',
  },
  // Clips the drawings to the photo's rounded corners.
  photoFrame: { borderRadius: ui.radius.photo, overflow: 'hidden' },
  postActions: { marginTop: space.xs },
  postTime: { ...ui.type.caption, color: ui.color.inkMuted, flexShrink: 1 },
  pressed: { opacity: 0.6 },
  removeLink: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  removeLinkText: { ...ui.type.captionStrong, color: ui.color.inkMuted, textDecorationLine: 'underline' },
  root: { backgroundColor: ui.color.canvas, flex: 1 },
  scrollContent: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    width: '100%',
  },
});
