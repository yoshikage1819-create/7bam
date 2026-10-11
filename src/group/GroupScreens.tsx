import { StatusBar } from 'expo-status-bar';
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

import { DemoPageCanvas } from '../demo/DemoPageCanvas';
import { SavePageImageButton } from '../demo/SavePageImageButton';
import { demoZineMaxPages, themeForLocalDate } from '../demo/demoState';
import { DemoButton, DemoNotice, demoStyles, fittedReaderWidth } from '../demo/demoUi';
import {
  cropSquareJpeg,
  createSamplePhoto,
  isPhotoSourceAvailable,
  pickPhoto,
} from '../demo/photoSource';
import { Icon } from '../ui/icons';
import {
  Avatar,
  Confetti,
  FadeImage,
  FadeInView,
  PressableScale,
  ProgressBar,
  ProgressSegments,
  Skeleton,
  Toast,
  ui,
} from '../ui/kit';
import type { GroupApi } from './groupApi';
import { loadZineBundle, pagePhotoPaths } from './groupData';
import type {
  GroupMember,
  GroupPost,
  GroupSummary,
  GroupZine,
  GroupZinePage,
} from './groupApiMapping';
import {
  avatarUriOf,
  buildInviteUrl,
  defaultZineTitle,
  errorMessage,
  formatMonthDay,
  formatTimeLeftToday,
  msLeftInGroupDay,
  inviteNoticeText,
  memberAvatarPaths,
  selectOthersTodayPosts,
  summarizeThemeProgress,
} from './groupLogic';
import {
  EmptyState,
  ErrorView,
  GroupHeader,
  LiveStatus,
  LoadingView,
  OthersPostItem,
  PhotoPlaceholder,
  PostTile,
  createUuid,
  errorCodeOf,
  groupStyles,
  useLiveData,
  type PhotoUrls,
} from './groupUi';

export type GroupScreenContext = {
  api: GroupApi;
  ensureUrls: (paths: readonly string[]) => void;
  groupId: string;
  memberId: string;
  urls: PhotoUrls;
};

const refreshIntervalMs = 15_000;

function nameOf(members: readonly GroupMember[], memberId: string) {
  return members.find((member) => member.memberId === memberId)?.displayName;
}

function avatarOf(members: readonly GroupMember[], memberId: string, urls: PhotoUrls) {
  return avatarUriOf(
    members.find((member) => member.memberId === memberId),
    urls,
  );
}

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

// Taking back one's own post: ask once, then call the API and reload.
type RemovingPost = { postId: string; working: boolean };

function useRemovePost(
  api: GroupApi,
  reload: () => Promise<void>,
  onRemoved: () => void,
) {
  const mountedRef = useMountedRef();
  const [removing, setRemoving] = useState<RemovingPost | undefined>();
  const [error, setError] = useState<string | undefined>();

  const ask = (postId: string) => {
    if (removing?.working) return;
    setError(undefined);
    setRemoving({ postId, working: false });
  };
  const cancel = () => {
    if (removing?.working) return;
    setError(undefined);
    setRemoving(undefined);
  };
  const confirm = () => {
    if (!removing || removing.working) return;
    const { postId } = removing;
    setRemoving({ postId, working: true });
    setError(undefined);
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
      (failure: unknown) => {
        if (!mountedRef.current) return;
        setRemoving(undefined);
        setError(errorMessage(errorCodeOf(failure), 'remove-post'));
      },
    );
  };
  return { ask, cancel, confirm, error, removing };
}

// The quiet control that starts taking a post back. `compact` is for the small
// tiles: a short visible label, the full sentence for screen readers.
function RemoveLink({
  compact = false,
  disabled = false,
  onPress,
  testID,
  label,
}: {
  compact?: boolean;
  disabled?: boolean;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={removeStyles.link}
      testID={testID}
    >
      <Text style={removeStyles.linkText}>{compact ? '取り下げる' : label}</Text>
    </Pressable>
  );
}

// The question that replaces the control, in the same place.
function RemoveConfirm({
  onNo,
  onYes,
  testIDBase,
  working,
}: {
  onNo: () => void;
  onYes: () => void;
  testIDBase: string;
  working: boolean;
}) {
  return (
    <View style={removeStyles.confirm} testID={`${testIDBase}-confirm`}>
      <Text accessibilityLiveRegion="polite" style={removeStyles.confirmText}>
        この写真を取り下げますか？ みんなの画面から見えなくなります。
      </Text>
      <View style={removeStyles.actions}>
        <View style={removeStyles.action}>
          <DemoButton
            disabled={working}
            label={working ? '取り下げています' : '取り下げる'}
            onPress={onYes}
            testID={`${testIDBase}-yes`}
            variant="primary"
          />
        </View>
        <View style={removeStyles.action}>
          <DemoButton
            disabled={working}
            label="やめる"
            onPress={onNo}
            testID={`${testIDBase}-no`}
          />
        </View>
      </View>
    </View>
  );
}

const removeStyles = StyleSheet.create({
  action: { flexGrow: 1, flexShrink: 1, minWidth: 140 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  checking: { color: ui.color.inkMuted, paddingTop: 14, ...ui.type.captionStrong },
  confirm: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: 8,
    paddingTop: 12,
  },
  confirmText: { color: ui.color.ink, ...ui.type.body },
  link: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  linkText: {
    color: ui.color.inkMuted,
    textDecorationLine: 'underline',
    ...ui.type.captionStrong,
  },
});

// ---------------------------------------------------------------------------
// 今日
// ---------------------------------------------------------------------------

type PendingPhoto = { postId: string; uri: string };

export function TodayTab({
  context,
  groupName,
  onOpenGroup,
  onOpenPhotos,
  timezone,
}: {
  context: GroupScreenContext;
  groupName: string;
  onOpenGroup: () => void;
  onOpenPhotos: () => void;
  // The Group's fixed timezone, for the "time left today" line.
  timezone: string;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const timeLeft = useTimeLeftToday(timezone);
  const live = useLiveData(async () => {
    const [today, posts, members] = await Promise.all([
      api.getToday(groupId),
      api.listPosts(groupId),
      api.listMembers(groupId),
    ]);
    // Own posts and the other Members' posts of today are both shown here.
    ensureUrls([
      ...posts.filter((post) => post.localDate === today).map((post) => post.objectPath),
      ...memberAvatarPaths(members),
    ]);
    return { members, posts, today };
  }, refreshIntervalMs);

  const mountedRef = useMountedRef();
  const [pending, setPending] = useState<PendingPhoto | undefined>();
  const [status, setStatus] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [message, setMessage] = useState<string | undefined>();
  const [pickFailed, setPickFailed] = useState(false);
  const [lastKind, setLastKind] = useState<GroupPost['kind'] | undefined>();
  // A removed post must not leave "投稿しました" behind.
  const remove = useRemovePost(api, live.reload, () => setLastKind(undefined));
  const canPick = isPhotoSourceAvailable();
  const screen = useWindowDimensions();

  if (live.status === 'loading') {
    return <LoadingView label="今日のテーマを読みこんでいます" testID="group-today-loading" />;
  }
  if (!live.data) {
    return (
      <ErrorView
        message={errorMessage(live.errorCode, 'load')}
        onRetry={live.refresh}
        testID="group-today-error"
      />
    );
  }

  const { members, posts, today } = live.data;
  const theme = themeForLocalDate(today);
  const progress = summarizeThemeProgress(posts, members, today);
  const myPosts = posts.filter(
    (post) => post.authorId === memberId && post.localDate === today,
  );
  const hasThemePost = myPosts.some((post) => post.kind === 'theme');
  const othersToday = selectOthersTodayPosts(posts, today, memberId);
  const busy = status !== 'idle';

  const preparePhoto = (uri: string | undefined) => {
    if (!uri) return;
    setPending({ postId: createUuid(), uri });
    setMessage(undefined);
    setLastKind(undefined);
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
    const uri = createSamplePhoto(posts.length + myPosts.length + today.length);
    if (uri) preparePhoto(uri);
    else setPickFailed(true);
  };

  const post = () => {
    if (!pending || busy) return;
    setStatus('uploading');
    setMessage(undefined);
    // The same post id is sent again on retry, so a retry never makes a second post.
    api.uploadPost(groupId, pending.uri, pending.postId).then(
      (created) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        setPending(undefined);
        setLastKind(created.kind);
        void live.reload();
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        setMessage(errorMessage(errorCodeOf(error), 'post'));
      },
    );
  };

  const [heroPost, ...otherPosts] = [...myPosts].sort(
    (left, right) => Number(right.kind === 'theme') - Number(left.kind === 'theme'),
  );
  const posted = heroPost !== undefined;
  const soloGroup = members.length === 1;
  const progressRatio =
    progress.memberCount > 0 ? progress.postedCount / progress.memberCount : 0;
  const themeType = posterThemeType(theme.title);
  // The preview shrinks on a short screen so the post button stays in view.
  const previewWidth = Math.max(
    160,
    Math.min(Math.min(screen.width, 520) - 40, (screen.height - 395) * 0.75),
  );

  const chooseControls = (
    <>
      {status === 'preparing' ? (
        <View
          accessibilityLabel="写真を準備しています"
          accessibilityRole="progressbar"
          accessible
          style={groupStyles.preparing}
          testID="group-today-preparing"
        >
          <ActivityIndicator color={ui.color.ink} />
          <Text style={groupStyles.pageLabel}>写真を準備しています</Text>
        </View>
      ) : (
        <View style={posted ? groupStyles.stack : groupStyles.heroActions}>
          {canPick ? (
            <DemoButton
              accessibilityHint="この端末の写真をえらぶか、カメラで撮ります。投稿すると、同じグループのメンバーに見えます。"
              icon={hasThemePost ? 'plus' : 'camera'}
              label={hasThemePost ? 'Otherを追加する' : '写真をえらぶ・撮る'}
              onPress={choose}
              testID="group-today-choose"
              variant={posted ? 'secondary' : 'primary'}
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
      {!canPick ? (
        <DemoNotice>
          この環境では写真の選択にまだ対応していません。
        </DemoNotice>
      ) : null}
    </>
  );

  // A group of one: inviting someone is what makes the rest worth doing. One
  // quiet line, because it is the only way a new group gets Members.
  const inviteLine =
    soloGroup && !pending ? (
      <View testID="group-today-invite">
        <Pressable
          accessibilityRole="button"
          onPress={onOpenGroup}
          style={groupStyles.inviteLine}
          testID="group-today-open-group"
        >
          <Text style={groupStyles.inviteLineText}>まだ、あなただけのグループです。</Text>
          <Text style={[groupStyles.inviteLineText, groupStyles.inviteLineLink]}>
            友だちを招待する
          </Text>
        </Pressable>
      </View>
    ) : null;

  const progressLine = (
    <View
      style={[groupStyles.progressWrap, posted ? groupStyles.progressWrapStart : null]}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={[groupStyles.heroProgress, posted ? groupStyles.heroProgressStart : null]}
        testID="group-today-progress"
      >
        {progress.label}
      </Text>
      <View style={groupStyles.heroBar}>
        <ProgressBar ratio={progressRatio} />
      </View>
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={[
        groupStyles.content,
        !pending && !posted ? groupStyles.contentGrow : null,
      ]}
      testID="group-today"
    >
      <GroupHeader compact groupName={groupName} members={members} urls={urls} />

      {pending ? (
        <FadeInView delay={60} style={demoStyles.section} testID="group-today-preview">
          <Text style={groupStyles.dateHeading}>{formatMonthDay(today)}</Text>
          <Text accessibilityRole="header" style={groupStyles.themeHeading}>
            {theme.title}
          </Text>
          <FadeImage
            accessibilityLabel="えらんだ写真のプレビュー"
            style={[groupStyles.preview, { width: previewWidth }]}
            uri={pending.uri}
          />
          <Text style={demoStyles.body}>
            {hasThemePost
              ? '今日のTheme Postは投稿ずみです。この写真はOtherとして投稿されます。'
              : '今日はじめての投稿は、Theme Postになります。'}
          </Text>
          {message ? (
            <DemoNotice role="alert" testID="group-today-failed">
              {message}
            </DemoNotice>
          ) : null}
          <View style={groupStyles.stack}>
            <DemoButton
              disabled={busy}
              icon="check"
              label={busy ? '投稿しています' : message ? 'もう一度投稿する' : '投稿する'}
              onPress={post}
              testID="group-today-post"
              variant="primary"
            />
            <DemoButton
              disabled={busy}
              label="えらびなおす"
              onPress={() => {
                setPending(undefined);
                setMessage(undefined);
              }}
              testID="group-today-discard"
            />
          </View>
        </FadeInView>
      ) : posted ? (
        <>
          <FadeInView delay={60} style={demoStyles.section}>
            <Text style={groupStyles.dateHeading}>{formatMonthDay(today)}</Text>
            <Text accessibilityRole="header" style={groupStyles.themeHeading}>
              {theme.title}
            </Text>
            {lastKind ? (
              <DemoNotice testID="group-today-posted">
                {lastKind === 'theme'
                  ? 'Theme Postとして投稿しました。'
                  : 'Otherとして投稿しました。'}
              </DemoNotice>
            ) : null}
            <View testID="group-today-mine">
              {/* Right after posting, the notice above is the one confirmation. */}
              <Text style={[groupStyles.sectionLabel, groupStyles.mineLabel]}>
                {hasThemePost && !lastKind ? '今日のTheme Postを投稿しました' : '今日の投稿'}
              </Text>
              <PostTile
                footer={
                  remove.removing?.postId === heroPost.id ? (
                    <RemoveConfirm
                      onNo={remove.cancel}
                      onYes={remove.confirm}
                      testIDBase="group-today-remove"
                      working={remove.removing.working}
                    />
                  ) : (
                    <RemoveLink
                      disabled={remove.removing?.working}
                      label="この投稿を取り下げる"
                      onPress={() => remove.ask(heroPost.id)}
                      testID="group-today-remove"
                    />
                  )
                }
                large
                post={heroPost}
                url={urls[heroPost.objectPath]}
              />
              {otherPosts.length > 0 ? (
                <View style={groupStyles.grid}>
                  {otherPosts.map((mine) => (
                    <PostTile
                      footer={
                        remove.removing?.postId === mine.id ? (
                          <Text style={removeStyles.checking}>確認中</Text>
                        ) : (
                          <RemoveLink
                            compact
                            disabled={remove.removing?.working}
                            label="この投稿を取り下げる"
                            onPress={() => remove.ask(mine.id)}
                            testID="group-today-remove"
                          />
                        )
                      }
                      key={mine.id}
                      post={mine}
                      url={urls[mine.objectPath]}
                    />
                  ))}
                </View>
              ) : null}
              {/* The small tiles are too narrow for the question, so it opens under them. */}
              {remove.removing && remove.removing.postId !== heroPost.id ? (
                <RemoveConfirm
                  onNo={remove.cancel}
                  onYes={remove.confirm}
                  testIDBase="group-today-remove"
                  working={remove.removing.working}
                />
              ) : null}
              {remove.error ? (
                <DemoNotice role="alert" testID="group-today-remove-error">
                  {remove.error}
                </DemoNotice>
              ) : null}
            </View>
            {progressLine}
          </FadeInView>

          <View style={groupStyles.rule} testID="group-today-others">
            <Text accessibilityRole="header" style={groupStyles.sectionTitle}>
              みんなの今日
            </Text>
            {othersToday.length > 0 ? (
              othersToday.map((other, index) => (
                <FadeInView delay={Math.min(index * 60, 300)} key={other.id}>
                  <OthersPostItem
                    authorAvatarUri={avatarOf(members, other.authorId, urls)}
                    authorName={nameOf(members, other.authorId) ?? 'メンバー'}
                    post={other}
                    url={urls[other.objectPath]}
                  />
                </FadeInView>
              ))
            ) : (
              <Text style={groupStyles.feedEmpty}>ほかのメンバーの投稿を待っています。</Text>
            )}
          </View>

          {inviteLine}

          <View style={groupStyles.rule}>
            <Text style={groupStyles.entryNote}>
              Theme以外の写真も、Otherとして追加できます。
            </Text>
            {chooseControls}
            {posts.length > 0 ? (
              <View style={groupStyles.entryStack}>
                <DemoButton
                  icon="book"
                  label="写真からZINEを作る"
                  onPress={onOpenPhotos}
                  testID="group-today-open-photos"
                  variant="quiet"
                />
              </View>
            ) : null}
          </View>
        </>
      ) : (
        <FadeInView delay={60} style={groupStyles.heroCard}>
          <Text style={groupStyles.heroDate}>{formatMonthDay(today)}</Text>
          <Text
            accessibilityRole="header"
            style={[groupStyles.heroTitle, themeType]}
          >
            {theme.title}
          </Text>
          <Text style={groupStyles.heroBody}>{theme.description}</Text>
          {/* SCR-TOD-001: how much of the Group's day is left, before the Camera CTA. */}
          {timeLeft ? (
            <Text style={todayStyles.timeLeft} testID="group-today-time-left">
              {timeLeft}
            </Text>
          ) : null}
          {chooseControls}
          {inviteLine}
          {progressLine}
        </FadeInView>
      )}
      <LiveStatus live={live} testID="group-today-live" />
    </ScrollView>
  );
}

// The Theme is set large like a poster title; longer Themes step down so the
// whole word always fits on screen.
// Re-read once a minute; the text only changes by the hour or the minute.
function useTimeLeftToday(timezone: string) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return formatTimeLeftToday(msLeftInGroupDay(nowMs, timezone));
}

const todayStyles = StyleSheet.create({
  timeLeft: {
    color: ui.color.inkMuted,
    marginTop: 12,
    textAlign: 'center',
    ...ui.type.captionStrong,
  },
});

function posterThemeType(title: string) {
  const length = Array.from(title).length;
  if (length <= 4) return ui.type.hero;
  if (length <= 6) return ui.type.heroMedium;
  if (length <= 10) return ui.type.heroSmall;
  return ui.type.largeTitle;
}

// ---------------------------------------------------------------------------
// 写真
// ---------------------------------------------------------------------------

export function PhotosTab({
  context,
  onOpenEditor,
  onOpenToday,
}: {
  context: GroupScreenContext;
  onOpenEditor: (zineId: string) => void;
  onOpenToday: () => void;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const live = useLiveData(async () => {
    const [today, posts, members] = await Promise.all([
      api.getToday(groupId),
      api.listPosts(groupId),
      api.listMembers(groupId),
    ]);
    ensureUrls([...posts.map((post) => post.objectPath), ...memberAvatarPaths(members)]);
    return { members, posts, today };
  }, refreshIntervalMs);

  const mountedRef = useMountedRef();
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const remove = useRemovePost(api, live.reload, () => setSelectedIds([]));
  // One id per selection, so pressing again after a lost reply cannot make a twin.
  const zineIdRef = useRef<{ id: string; key: string } | undefined>(undefined);

  if (live.status === 'loading') {
    return <LoadingView label="写真を読みこんでいます" shape="grid" testID="group-photos-loading" />;
  }
  if (!live.data) {
    return (
      <ErrorView
        message={errorMessage(live.errorCode, 'load')}
        onRetry={live.refresh}
        testID="group-photos-error"
      />
    );
  }

  const { members, posts, today } = live.data;

  if (posts.length === 0) {
    return (
      <ScrollView contentContainerStyle={groupStyles.content} testID="group-photos-empty">
        <Text accessibilityRole="header" style={groupStyles.pageTitle}>
          写真
        </Text>
        <EmptyState
          icon="grid"
          text="まだ写真がありません。「今日」から最初の一枚を投稿してください。"
        >
          <View style={groupStyles.emptyAction}>
            <DemoButton
              icon="sun"
              label="今日のテーマを見る"
              onPress={onOpenToday}
              testID="group-photos-open-today"
              variant="primary"
            />
          </View>
        </EmptyState>
        <LiveStatus live={live} testID="group-photos-live" />
      </ScrollView>
    );
  }

  // Drop selections whose post is no longer listed.
  const selected = selectedIds.filter((id) => posts.some((post) => post.id === id));
  const atLimit = selected.length >= demoZineMaxPages;
  const dates = [...new Set(posts.map((post) => post.localDate))].sort((left, right) =>
    right.localeCompare(left),
  );

  // Only the author is offered the take-back, and only for a single selection.
  const ownSelected =
    selected.length === 1
      ? posts.find((post) => post.id === selected[0] && post.authorId === memberId)
      : undefined;

  const toggle = (postId: string) => {
    setMessage(undefined);
    remove.cancel();
    setSelectedIds(
      selected.includes(postId)
        ? selected.filter((id) => id !== postId)
        : atLimit
          ? selected
          : [...selected, postId],
    );
  };

  const createZine = () => {
    if (creating || selected.length === 0) return;
    setCreating(true);
    setMessage(undefined);
    const key = `${groupId}:${selected.join(',')}`;
    if (zineIdRef.current?.key !== key) zineIdRef.current = { id: createUuid(), key };
    api.createZine(groupId, defaultZineTitle(today), selected, zineIdRef.current.id).then(
      (zineId) => {
        zineIdRef.current = undefined;
        if (!mountedRef.current) return;
        setCreating(false);
        setSelectedIds([]);
        onOpenEditor(zineId);
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setCreating(false);
        setMessage(errorMessage(errorCodeOf(error), 'zine'));
      },
    );
  };

  return (
    <View style={groupStyles.body}>
      <ScrollView
        contentContainerStyle={[
          groupStyles.content,
          selected.length > 0 ? groupStyles.contentWithDock : null,
        ]}
        testID="group-photos"
      >
        <Text accessibilityRole="header" style={groupStyles.pageTitle}>
          写真
        </Text>
        <Text style={groupStyles.screenIntro}>
          ZINEに入れたい写真を、ページにしたい順にえらんでください（{demoZineMaxPages}枚まで）。
        </Text>
        {dates.map((date) => (
          <View key={date} style={demoStyles.section}>
            <Text style={groupStyles.dateHeading}>
              {formatMonthDay(date)}・
              <Text style={groupStyles.dateTheme}>{themeForLocalDate(date).title}</Text>
            </Text>
            <View style={groupStyles.grid}>
              {posts
                .filter((post) => post.localDate === date)
                .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
                .map((post) => {
                  const order = selected.indexOf(post.id);
                  return (
                    <PostTile
                      authorAvatarUri={avatarOf(members, post.authorId, urls)}
                      authorName={nameOf(members, post.authorId)}
                      disabled={order < 0 && atLimit}
                      key={post.id}
                      onPress={() => toggle(post.id)}
                      post={post}
                      selectionOrder={order < 0 ? undefined : order + 1}
                      url={urls[post.objectPath]}
                    />
                  );
                })}
            </View>
          </View>
        ))}
        <LiveStatus live={live} testID="group-photos-live" />
      </ScrollView>
      {selected.length > 0 ? (
        <FadeInView distance={16} style={groupStyles.actionDock}>
          <View style={groupStyles.actionBar} testID="group-photos-actions">
            {/* One compact row for the count and "start over" keeps the grid visible. */}
            <View style={photoSheet.head}>
              <Text accessibilityLiveRegion="polite" style={[groupStyles.actionCount, photoSheet.count]}>
                {selected.length}枚えらんでいます
                {atLimit ? `（${demoZineMaxPages}枚まで）` : ''}
              </Text>
              <DemoButton
                disabled={creating}
                label="えらびなおす"
                onPress={() => {
                  remove.cancel();
                  setSelectedIds([]);
                }}
                testID="group-photos-clear"
                variant="quiet"
              />
            </View>
            {message ? (
              <DemoNotice role="alert" testID="group-photos-error-message">
                {message}
              </DemoNotice>
            ) : null}
            <DemoButton
              disabled={creating}
              icon="book"
              label={creating ? 'ZINEを作っています' : 'この順でZINEを作る'}
              onPress={createZine}
              testID="group-photos-create-zine"
              variant="primary"
            />
            {ownSelected ? (
              remove.removing?.postId === ownSelected.id ? (
                <RemoveConfirm
                  onNo={remove.cancel}
                  onYes={remove.confirm}
                  testIDBase="group-photos-remove"
                  working={remove.removing.working}
                />
              ) : (
                <RemoveLink
                  disabled={creating || remove.removing?.working}
                  label="この写真を取り下げる"
                  onPress={() => remove.ask(ownSelected.id)}
                  testID="group-photos-remove"
                />
              )
            ) : null}
            {remove.error ? (
              <DemoNotice role="alert" testID="group-photos-remove-error">
                {remove.error}
              </DemoNotice>
            ) : null}
          </View>
        </FadeInView>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// ZINE
// ---------------------------------------------------------------------------

type ZineListItem = { coverPath: string | undefined; pageCount: number; zine: GroupZine };

export function ZinesTab({
  context,
  onOpen,
  onOpenPhotos,
}: {
  context: GroupScreenContext;
  onOpen: (zine: GroupZine) => void;
  onOpenPhotos: () => void;
}) {
  const { api, ensureUrls, groupId, urls } = context;
  const live = useLiveData(async (): Promise<ZineListItem[]> => {
    const [zines, posts] = await Promise.all([api.listZines(groupId), api.listPosts(groupId)]);
    const pageLists = await Promise.all(zines.map((zine) => api.listZinePages(zine.id)));
    const items = zines.map((zine, index) => {
      const pages: GroupZinePage[] = pageLists[index];
      const first = pages.slice().sort((left, right) => left.position - right.position)[0];
      const coverPath = first
        ? posts.find((post) => post.id === first.postId)?.objectPath
        : undefined;
      return { coverPath, pageCount: pages.length, zine };
    });
    ensureUrls(items.flatMap((item) => (item.coverPath ? [item.coverPath] : [])));
    return items;
  }, refreshIntervalMs);

  if (live.status === 'loading') {
    return <LoadingView label="ZINEを読みこんでいます" shape="list" testID="group-zines-loading" />;
  }
  if (!live.data) {
    return (
      <ErrorView
        message={errorMessage(live.errorCode, 'load')}
        onRetry={live.refresh}
        testID="group-zines-error"
      />
    );
  }

  const items = live.data;
  const sections = [
    ['つくりかけ', items.filter((item) => item.zine.status === 'editing')],
    ['完成したZINE', items.filter((item) => item.zine.status === 'completed')],
  ] as const;

  return (
    <ScrollView contentContainerStyle={groupStyles.content} testID="group-zines">
      <Text accessibilityRole="header" style={groupStyles.pageTitle}>
        ZINE
      </Text>
      {items.length === 0 ? (
        <EmptyState
          icon="book"
          text="まだZINEがありません。「写真」で写真をえらぶと、ZINEを作れます。"
        >
          <View style={groupStyles.emptyAction}>
            <DemoButton
              icon="grid"
              label="写真をえらぶ"
              onPress={onOpenPhotos}
              testID="group-zines-open-photos"
              variant="primary"
            />
          </View>
        </EmptyState>
      ) : null}
      {sections.map(([label, section]) =>
        section.length > 0 ? (
          <View key={label} style={demoStyles.section}>
            <Text style={groupStyles.sectionLabel}>{label}</Text>
            {section
              .slice()
              .sort((left, right) => right.zine.createdAt.localeCompare(left.zine.createdAt))
              .map(({ coverPath, pageCount, zine }, index) => {
                const coverUrl = coverPath ? urls[coverPath] : undefined;
                const completed = zine.status === 'completed';
                return (
                  <FadeInView delay={Math.min(index * 60, 300)} key={zine.id}>
                    <PressableScale
                      accessibilityHint={
                        completed ? '完成したZINEを読みます。' : 'つくりかけのZINEを編集します。'
                      }
                      accessibilityLabel={`${zine.title}、${pageCount}ページ、${completed ? '完成' : '編集中'}`}
                      accessibilityRole="button"
                      onPress={() => onOpen(zine)}
                      pressedScale={0.98}
                      style={groupStyles.zineCard}
                      testID={`group-zine-${zine.status}`}
                    >
                      {coverUrl ? (
                        <FadeImage style={groupStyles.zineCover} uri={coverUrl} />
                      ) : coverPath ? (
                        <Skeleton style={groupStyles.zineCoverPlaceholder} />
                      ) : (
                        <View style={groupStyles.zineCoverPlaceholder} />
                      )}
                      <View style={groupStyles.zineText}>
                        <Text numberOfLines={2} style={groupStyles.zineTitle}>
                          {zine.title}
                        </Text>
                        <View style={groupStyles.zineMeta}>
                          <View style={groupStyles.zineMark}>
                            <Icon
                              color={completed ? ui.color.success : ui.color.inkMuted}
                              name={completed ? 'check' : 'pen'}
                              size={14}
                              strokeWidth={2.4}
                            />
                            <Text style={groupStyles.zineMarkText}>
                              {completed ? '完成' : '編集中'}
                            </Text>
                          </View>
                          <Text style={groupStyles.zineMetaText}>{pageCount}ページ</Text>
                        </View>
                      </View>
                    </PressableScale>
                  </FadeInView>
                );
              })}
          </View>
        ) : null,
      )}
      <LiveStatus live={live} testID="group-zines-live" />
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// グループ
// ---------------------------------------------------------------------------

function inviteBase() {
  if (typeof window === 'undefined' || !window.location || !window.location.origin) {
    return undefined;
  }
  return { origin: window.location.origin, pathname: window.location.pathname };
}

export function GroupTab({
  activeGroupId,
  context,
  groups,
  groupName,
  onSelectGroup,
}: {
  activeGroupId: string;
  context: GroupScreenContext;
  groupName: string;
  groups: readonly GroupSummary[];
  onSelectGroup: (groupId: string) => void;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const live = useLiveData(async () => {
    const members = await api.listMembers(groupId);
    ensureUrls(memberAvatarPaths(members));
    return members;
  }, refreshIntervalMs);
  const mountedRef = useMountedRef();
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<string | undefined>();
  const sampleCountRef = useRef(0);
  const canPickAvatar = isPhotoSourceAvailable();
  const me = live.data?.find((member) => member.memberId === memberId);
  const [inviteUrl, setInviteUrl] = useState<string | undefined>();
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [toastId, setToastId] = useState(0);
  const canShare = inviteBase() !== undefined;
  // The phone's own share sheet (LINE, Messages, ...) when the browser has one.
  const [canUseShareSheet] = useState(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
  );

  const createInvite = () => {
    const base = inviteBase();
    if (!base || inviting) return;
    setInviting(true);
    setMessage(undefined);
    setCopyState('idle');
    api.createInvite(groupId).then(
      (token) => {
        if (!mountedRef.current) return;
        setInviting(false);
        setInviteUrl(buildInviteUrl(base.origin, base.pathname, token));
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setInviting(false);
        setMessage(errorMessage(errorCodeOf(error), 'invite'));
      },
    );
  };

  const copy = () => {
    if (!inviteUrl) return;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard) {
      setCopyState('failed');
      return;
    }
    clipboard.writeText(inviteUrl).then(
      () => {
        if (!mountedRef.current) return;
        setCopyState('copied');
        setToastId((value) => value + 1);
      },
      () => {
        if (mountedRef.current) setCopyState('failed');
      },
    );
  };

  // Pick (or draw a sample), crop to a square, upload, then show the new icon.
  const changeAvatar = (sample: boolean) => {
    if (avatarBusy) return;
    setAvatarBusy(true);
    setAvatarMessage(undefined);
    let photo: Promise<string | undefined>;
    if (sample) {
      sampleCountRef.current += 1;
      photo = Promise.resolve(
        createSamplePhoto((live.data?.length ?? 0) + sampleCountRef.current),
      );
    } else {
      photo = pickPhoto();
    }
    photo
      .then(async (picked) => {
        // Closing the chooser without a photo is not an error.
        if (!picked) return undefined;
        const squared = await cropSquareJpeg(picked);
        if (!squared) throw new Error('could not crop the photo');
        return api.setAvatar(groupId, squared);
      })
      .then(
        (path) => {
          if (!mountedRef.current) return;
          setAvatarBusy(false);
          if (!path) return;
          ensureUrls([path]);
          void live.reload();
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          setAvatarBusy(false);
          setAvatarMessage(errorMessage(errorCodeOf(error), 'avatar'));
        },
      );
  };

  const openShareSheet = () => {
    if (!inviteUrl || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return;
    }
    // Closing the sheet without sharing rejects; that is not an error to show.
    navigator
      .share({ text: `7bamの「${groupName}」に招待します。`, url: inviteUrl })
      .catch(() => undefined);
  };

  return (
    <View style={groupStyles.body}>
      <ScrollView contentContainerStyle={groupStyles.content} testID="group-group">
        <GroupHeader groupName={groupName} heading members={live.data} urls={urls} />

        {me ? (
          <View style={groupStyles.youBlock} testID="group-me">
            <View style={groupStyles.youRow}>
              <Avatar
                name={me.displayName}
                seed={me.memberId}
                size={64}
                uri={avatarUriOf(me, urls)}
              />
              <Text numberOfLines={2} style={groupStyles.youName} testID="group-me-name">
                {me.displayName}
              </Text>
            </View>
            {canPickAvatar ? (
              <View style={groupStyles.stack}>
                <DemoButton
                  disabled={avatarBusy}
                  icon="camera"
                  label={avatarBusy ? 'アイコンを変えています' : 'アイコンを変える'}
                  onPress={() => changeAvatar(false)}
                  testID="group-avatar-change"
                />
                <DemoButton
                  disabled={avatarBusy}
                  label="サンプルでためす"
                  onPress={() => changeAvatar(true)}
                  testID="group-avatar-sample"
                  variant="quiet"
                />
              </View>
            ) : null}
            {avatarMessage ? (
              <DemoNotice role="alert" testID="group-avatar-error">
                {avatarMessage}
              </DemoNotice>
            ) : null}
            <Text style={groupStyles.youNote}>アイコンは、同じグループのメンバーだけに見えます。</Text>
          </View>
        ) : null}

        <View style={demoStyles.section}>
          <Text style={groupStyles.sectionLabel}>メンバー</Text>
          {live.status === 'loading' ? (
            <View style={groupStyles.loadingList}>
              <Skeleton style={groupStyles.memberSkeleton} />
              <Skeleton style={groupStyles.memberSkeleton} />
            </View>
          ) : live.data ? (
            <View style={groupStyles.memberCard}>
              {live.data.map((member) => (
                <View key={member.memberId} style={groupStyles.memberRow}>
                  <Avatar
                    name={member.displayName}
                    seed={member.memberId}
                    size={36}
                    uri={avatarUriOf(member, urls)}
                  />
                  <Text style={groupStyles.memberName} testID="group-member">
                    {member.displayName}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <ErrorView
              compact
              message={errorMessage(live.errorCode, 'load')}
              onRetry={live.refresh}
              testID="group-members-error"
            />
          )}
        </View>

        <View style={demoStyles.section}>
          <Text style={groupStyles.sectionLabel}>招待</Text>
          <View style={groupStyles.stack}>
            <DemoButton
              disabled={inviting || !canShare}
              icon="link"
              label={inviting ? '作っています' : '招待リンクを作る'}
              onPress={createInvite}
              testID="group-invite-create"
              variant={inviteUrl ? 'secondary' : 'primary'}
            />
          </View>
          {!canShare ? (
            <DemoNotice>この環境では招待リンクを作れません。</DemoNotice>
          ) : null}
          {message ? (
            <DemoNotice role="alert" testID="group-invite-error">
              {message}
            </DemoNotice>
          ) : null}
          {inviteUrl ? (
            <FadeInView style={groupStyles.inviteCard} testID="group-invite-result">
              <TextInput
                accessibilityLabel="招待リンク"
                editable={false}
                multiline
                selectTextOnFocus
                style={groupStyles.inviteUrl}
                testID="group-invite-url"
                value={inviteUrl}
              />
              <View style={groupStyles.stack}>
                {canUseShareSheet ? (
                  <DemoButton
                    accessibilityHint="LINEやメッセージなど、送り先をえらぶ画面をひらきます。"
                    icon="users"
                    label="友だちに送る"
                    onPress={openShareSheet}
                    testID="group-invite-share"
                    variant="primary"
                  />
                ) : null}
                <DemoButton
                  icon="link"
                  label="コピー"
                  onPress={copy}
                  testID="group-invite-copy"
                  variant={canUseShareSheet ? 'secondary' : 'primary'}
                />
              </View>
              {copyState === 'copied' ? (
                <DemoNotice testID="group-invite-copied">コピーしました</DemoNotice>
              ) : null}
              {copyState === 'failed' ? (
                <DemoNotice role="alert">
                  コピーできませんでした。リンクを選んで、手でコピーしてください。
                </DemoNotice>
              ) : null}
              <Text style={demoStyles.body}>{inviteNoticeText}</Text>
            </FadeInView>
          ) : null}
        </View>

        {groups.length > 1 ? (
          <View style={demoStyles.section} testID="group-switcher">
            <Text style={groupStyles.sectionLabel}>グループをきりかえる</Text>
            <View style={demoStyles.row}>
              {groups.map((group) => (
                <DemoButton
                  key={group.id}
                  label={group.name}
                  onPress={() => onSelectGroup(group.id)}
                  selected={group.id === activeGroupId}
                  testID={`group-switch-${group.id}`}
                />
              ))}
            </View>
          </View>
        ) : null}
        <LiveStatus live={live} testID="group-group-live" />
      </ScrollView>
      {toastId > 0 ? (
        <Toast
          key={toastId}
          message="コピーしました"
          onDone={() => setToastId(0)}
          testID="group-invite-toast"
        />
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Reader (completed ZINE only)
// ---------------------------------------------------------------------------

export function GroupReader({
  context,
  onBack,
  zineId,
}: {
  context: GroupScreenContext;
  onBack: () => void;
  zineId: string;
}) {
  const { api, ensureUrls, groupId, urls } = context;
  // A completed ZINE never changes, so it is not polled.
  const live = useLiveData(async () => {
    const bundle = await loadZineBundle(api, groupId, zineId);
    ensureUrls(pagePhotoPaths(bundle));
    return bundle;
  }, 0);
  const [pageIndex, setPageIndex] = useState(0);
  const readerWidth = fittedReaderWidth(useWindowDimensions());

  if (live.status === 'loading') {
    return <LoadingView label="ZINEを読みこんでいます" testID="group-reader-loading" />;
  }
  if (!live.data) {
    return (
      <View style={demoStyles.screen}>
        <ErrorView
          message={errorMessage(live.errorCode, 'load')}
          onRetry={live.refresh}
          testID="group-reader-error"
        />
        <View style={demoStyles.row}>
          <DemoButton label="← ZINE一覧へ" onPress={onBack} testID="group-reader-back" variant="quiet" />
        </View>
      </View>
    );
  }

  const { pages, posts, zine } = live.data;
  if (zine.status !== 'completed' || pages.length === 0) {
    return (
      <View style={demoStyles.screen}>
        <DemoNotice role="alert">このZINEはまだ読めません。</DemoNotice>
        <View style={demoStyles.row}>
          <DemoButton label="← ZINE一覧へ" onPress={onBack} testID="group-reader-back" variant="quiet" />
        </View>
      </View>
    );
  }

  const lastIndex = pages.length - 1;
  const current = Math.min(pageIndex, lastIndex);
  const page = pages[current];
  const post = posts.find((candidate) => candidate.id === page.postId);
  const url = post ? urls[post.objectPath] : undefined;

  return (
    <View style={groupStyles.readerScreen}>
      <StatusBar style="dark" />
      {/* Back, the title and the page segments stay in one fixed place. */}
      <View style={groupStyles.readerHead}>
        <View style={groupStyles.readerBar}>
          <PressableScale
            accessibilityLabel="← ZINE一覧へ"
            accessibilityRole="button"
            onPress={onBack}
            style={groupStyles.readerBack}
            testID="group-reader-back"
          >
            <Icon color={ui.color.ink} name="back" size={24} />
          </PressableScale>
          <Text accessibilityRole="header" numberOfLines={2} style={groupStyles.readerTitle}>
            {zine.title}
          </Text>
        </View>
        <View style={groupStyles.readerSegments}>
          <ProgressSegments count={pages.length} current={current} />
        </View>
      </View>
      <ScrollView
        contentContainerStyle={groupStyles.readerContent}
        style={groupStyles.readerScreen}
        testID="group-reader"
      >
        <FadeInView style={[groupStyles.readerCanvas, { alignSelf: 'center', width: readerWidth }]}>
          {url ? (
            <DemoPageCanvas
              accessibilityLabel={`${zine.title}、${pages.length}ページ中${current + 1}ページ目`}
              photoUri={url}
              snapshot={page.decoration}
              testID="group-reader-page"
            />
          ) : (
            <PhotoPlaceholder style={groupStyles.readerPlaceholder} />
          )}
          {/* Tap the left or right half to turn the page; the buttons below do the same. */}
          <Pressable
            accessible={false}
            disabled={current === 0}
            focusable={false}
            onPress={() => setPageIndex(Math.max(0, current - 1))}
            style={readerTapZone.left}
          />
          <Pressable
            accessible={false}
            disabled={current >= lastIndex}
            focusable={false}
            onPress={() => setPageIndex(Math.min(lastIndex, current + 1))}
            style={readerTapZone.right}
          />
        </FadeInView>
        <View style={groupStyles.readerPager}>
          <DemoButton
            disabled={current === 0}
            label="前のページ"
            onPress={() => setPageIndex(Math.max(0, current - 1))}
            testID="group-reader-previous"
          />
          <Text style={groupStyles.readerPageLabel}>
            {current + 1} / {pages.length}
          </Text>
          <DemoButton
            disabled={current >= lastIndex}
            label="次のページ"
            onPress={() => setPageIndex(Math.min(lastIndex, current + 1))}
            testID="group-reader-next"
          />
        </View>
        {url ? (
          <SavePageImageButton
            key={page.id}
            note="ほかのメンバーの写真がふくまれます。グループの外に送るときは、ひとこと声をかけましょう。"
            pageNumber={current + 1}
            photoUri={url}
            snapshot={page.decoration}
            testID="group-reader-save-image"
            title={zine.title}
          />
        ) : null}
      </ScrollView>
      <Confetti />
    </View>
  );
}

const readerTapZone = StyleSheet.create({
  left: { bottom: 0, left: 0, position: 'absolute', top: 0, width: '50%' },
  right: { bottom: 0, position: 'absolute', right: 0, top: 0, width: '50%' },
});

const photoSheet = StyleSheet.create({
  count: { flex: 1 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8 },
});
