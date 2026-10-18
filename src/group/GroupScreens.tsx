import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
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
import { demoZineMaxPages } from '../demo/demoState';
import { DemoButton, DemoNotice, demoStyles, fittedReaderWidth } from '../demo/demoUi';
import { cropSquareJpeg, isPhotoSourceAvailable, pickPhoto } from '../demo/photoSource';
import { Icon } from '../ui/icons';
import {
  Avatar,
  AvatarStack,
  Confetti,
  FadeImage,
  FadeInView,
  PressableScale,
  ProgressSegments,
  Skeleton,
  Toast,
  ui,
} from '../ui/kit';
import type { GroupApi } from './groupApi';
import { loadZineBundle, pagePhotoPaths } from './groupData';
import type {
  GroupMember,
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
  inviteNoticeText,
  memberAvatarPaths,
} from './groupLogic';
import {
  EmptyState,
  ErrorView,
  GroupHeader,
  LiveStatus,
  LoadingView,
  PhotoPlaceholder,
  PostTile,
  createUuid,
  errorCodeOf,
  groupStyles,
  useLiveData,
  ZoomableAvatar,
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
// ZINE row (the Current ZINE on the Group page and the ZINE list)
// ---------------------------------------------------------------------------

type ZineListItem = {
  coverPath: string | undefined;
  pageCount: number;
  // The photos already in the ZINE, when the screen needs to know them.
  postIds?: readonly string[];
  zine: GroupZine;
};

function ZineRow({
  item,
  onPress,
  testID,
  urls,
}: {
  item: ZineListItem;
  onPress: () => void;
  testID: string;
  urls: PhotoUrls;
}) {
  const { coverPath, pageCount, zine } = item;
  const coverUrl = coverPath ? urls[coverPath] : undefined;
  const completed = zine.status === 'completed';
  return (
    <PressableScale
      accessibilityHint={completed ? '完成したZINEを読みます。' : 'つくりかけのZINEを編集します。'}
      accessibilityLabel={`${zine.title}、${pageCount}ページ、${completed ? '完成' : '編集中'}`}
      accessibilityRole="button"
      onPress={onPress}
      pressedScale={0.98}
      style={groupStyles.zineCard}
      testID={testID}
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
            <Text style={groupStyles.zineMarkText}>{completed ? '完成' : '編集中'}</Text>
          </View>
          <Text style={groupStyles.zineMetaText}>{pageCount}ページ</Text>
        </View>
      </View>
    </PressableScale>
  );
}

// ---------------------------------------------------------------------------
// グループ (Group Home): members, the ZINE being made, photos, invite
// ---------------------------------------------------------------------------

export function GroupPage({
  context,
  groupName,
  onOpenEditor,
  onOpenSwitcher,
  onOpenToday,
}: {
  context: GroupScreenContext;
  groupName: string;
  onOpenEditor: (zineId: string) => void;
  onOpenSwitcher: () => void;
  onOpenToday: () => void;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const live = useLiveData(async () => {
    const [today, posts, members, zines, groups] = await Promise.all([
      api.getToday(groupId),
      api.listPosts(groupId),
      api.listMembers(groupId),
      api.listZines(groupId),
      api.listGroups(),
    ]);
    const iconPath = groups.find((group) => group.id === groupId)?.iconPath;
    // The ZINE being made is the newest one that is still editable.
    const newest = zines
      .filter((zine) => zine.status === 'editing')
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
    let current: ZineListItem | undefined;
    if (newest) {
      const pages = await api.listZinePages(newest.id);
      const first = pages.slice().sort((left, right) => left.position - right.position)[0];
      current = {
        coverPath: first ? posts.find((post) => post.id === first.postId)?.objectPath : undefined,
        pageCount: pages.length,
        postIds: pages.map((page) => page.postId),
        zine: newest,
      };
    }
    ensureUrls([
      ...posts.map((post) => post.objectPath),
      ...memberAvatarPaths(members),
      ...(current?.coverPath ? [current.coverPath] : []),
      ...(iconPath ? [iconPath] : []),
    ]);
    return { current, iconPath, members, posts, today };
  }, refreshIntervalMs);

  const mountedRef = useMountedRef();
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const [toastId, setToastId] = useState(0);
  const remove = useRemovePost(api, live.reload, () => setSelectedIds([]));
  // One id per selection, so pressing again after a lost reply cannot make a twin.
  const zineIdRef = useRef<{ id: string; key: string } | undefined>(undefined);
  const [adding, setAdding] = useState(false);
  const [iconBusy, setIconBusy] = useState(false);
  const [iconMessage, setIconMessage] = useState<string | undefined>();
  // The Member list is folded into one line until the person opens it.
  const [membersOpen, setMembersOpen] = useState(false);

  if (live.status === 'loading') {
    return <LoadingView label="グループを読みこんでいます" shape="grid" testID="group-photos-loading" />;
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

  const { current, iconPath, members, posts, today } = live.data;

  // Pick a photo, crop it to a square, and make it the Group's icon.
  const changeIcon = () => {
    if (iconBusy) return;
    setIconBusy(true);
    setIconMessage(undefined);
    pickPhoto()
      .then(async (picked) => {
        // Closing the chooser without a photo is not an error.
        if (!picked) return undefined;
        const squared = await cropSquareJpeg(picked);
        if (!squared) throw new Error('could not crop the photo');
        return api.setGroupIcon(groupId, squared);
      })
      .then(
        (path) => {
          if (!mountedRef.current) return;
          setIconBusy(false);
          if (!path) return;
          ensureUrls([path]);
          void live.reload();
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          setIconBusy(false);
          setIconMessage(errorMessage(errorCodeOf(error), 'group-icon'));
        },
      );
  };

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

  // Whether the selection can go into the ZINE that is being made.
  const currentPostIds = current?.postIds ?? [];
  const roomInCurrent = demoZineMaxPages - (current?.pageCount ?? 0);
  const alreadyInCurrent = selected.some((id) => currentPostIds.includes(id));
  const addBlocked = alreadyInCurrent
    ? 'えらんだ写真は、もうこのZINEに入っています。'
    : selected.length > roomInCurrent
      ? roomInCurrent > 0
        ? `このZINEに追加できるのは、あと${roomInCurrent}枚です。`
        : `このZINEは、もう${demoZineMaxPages}ページあります。`
      : undefined;

  const addToCurrent = () => {
    if (!current || adding || creating || selected.length === 0 || addBlocked) return;
    setAdding(true);
    setMessage(undefined);
    const zineId = current.zine.id;
    api.addZinePages(zineId, selected).then(
      () => {
        if (!mountedRef.current) return;
        setAdding(false);
        setSelectedIds([]);
        onOpenEditor(zineId);
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setAdding(false);
        setMessage(errorMessage(errorCodeOf(error), 'add-pages'));
        void live.reload();
      },
    );
  };

  const createZine = () => {
    if (creating || adding || selected.length === 0) return;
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
        testID="group-group"
      >
        <GroupHeader
          groupName={groupName}
          nameTestID="group-switch-open"
          onPressName={onOpenSwitcher}
          urls={urls}
        />

        <View style={groupIcon.row} testID="group-icon">
          <Avatar
            name={groupName}
            seed={groupId}
            size={56}
            uri={iconPath ? urls[iconPath] : undefined}
          />
          <View style={groupIcon.text}>
            <Text style={groupStyles.quietLine}>グループのアイコン</Text>
            {isPhotoSourceAvailable() ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: iconBusy }}
                disabled={iconBusy}
                hitSlop={8}
                onPress={changeIcon}
                testID="group-icon-change"
              >
                <Text style={groupIcon.link}>
                  {iconBusy ? '変えています' : iconPath ? '写真を変える' : '写真をえらぶ'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        {iconMessage ? (
          <DemoNotice role="alert" testID="group-icon-error">
            {iconMessage}
          </DemoNotice>
        ) : null}

        <View style={demoStyles.section}>
          <Pressable
            accessibilityHint={membersOpen ? 'メンバーの一覧をとじます。' : 'メンバー全員を表示します。'}
            accessibilityLabel={`メンバー ${members.length}人`}
            accessibilityRole="button"
            accessibilityState={{ expanded: membersOpen }}
            aria-expanded={membersOpen}
            onPress={() => setMembersOpen((open) => !open)}
            style={groupStyles.memberSummary}
            testID="group-members-toggle"
          >
            <Text style={groupStyles.sectionLabel}>メンバー</Text>
            <View style={groupStyles.memberSummaryStack}>
              <AvatarStack
                max={6}
                members={members.map((member) => ({
                  id: member.memberId,
                  name: member.displayName,
                  uri: avatarUriOf(member, urls),
                }))}
                size={28}
              />
            </View>
            <Text style={groupStyles.quietLine}>{members.length}人</Text>
            {/* The left chevron turned to point down (closed) or up (open). */}
            <View
              accessible={false}
              style={{ transform: [{ rotate: membersOpen ? '90deg' : '-90deg' }] }}
            >
              <Icon color={ui.color.inkMuted} name="back" size={18} />
            </View>
          </Pressable>
          {membersOpen ? (
            <View style={groupStyles.memberCard} testID="group-members-list">
              {members.map((member) => (
                <View key={member.memberId} style={groupStyles.memberRow}>
                  <ZoomableAvatar
                    name={member.displayName}
                    seed={member.memberId}
                    size={36}
                    testID="group-member-avatar"
                    uri={avatarUriOf(member, urls)}
                  />
                  <Text style={groupStyles.memberName} testID="group-member">
                    {member.displayName}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={demoStyles.section}>
          <Text accessibilityRole="header" style={groupStyles.sectionLabel}>
            いま作っているZINE
          </Text>
          {current ? (
            <ZineRow
              item={current}
              onPress={() => onOpenEditor(current.zine.id)}
              testID="group-current-zine"
              urls={urls}
            />
          ) : (
            <Text style={groupStyles.quietLine} testID="group-current-zine-empty">
              いま作っているZINEはありません。下の写真をえらんで作れます。
            </Text>
          )}
        </View>

        <View
          style={demoStyles.section}
          testID={posts.length > 0 ? 'group-photos' : 'group-photos-empty'}
        >
          <Text accessibilityRole="header" style={groupStyles.sectionLabel}>
            写真
          </Text>
          {posts.length === 0 ? (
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
          ) : (
            <>
              <Text style={groupStyles.screenIntro}>
                ZINEに入れたい写真を、ページにしたい順にえらんでください（{demoZineMaxPages}枚まで）。
              </Text>
              {dates.map((date) => (
                <View key={date} style={demoStyles.section}>
                  <Text style={groupStyles.dateHeading}>{formatMonthDay(date)}</Text>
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
            </>
          )}
        </View>

        <InviteSection
          api={api}
          groupId={groupId}
          groupName={groupName}
          onCopied={() => setToastId((value) => value + 1)}
        />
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
                disabled={creating || adding}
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
            {current ? (
              <View style={photoSheet.add}>
                <DemoButton
                  disabled={adding || creating || addBlocked !== undefined}
                  icon="plus"
                  label={adding ? '追加しています' : `「${current.zine.title}」に追加する`}
                  onPress={addToCurrent}
                  testID="group-photos-add-to-zine"
                  variant="primary"
                />
                {addBlocked ? (
                  <Text style={groupStyles.quietLine} testID="group-photos-add-blocked">
                    {addBlocked}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <DemoButton
              disabled={creating || adding}
              icon="book"
              label={
                creating ? 'ZINEを作っています' : current ? 'あたらしいZINEを作る' : 'この順でZINEを作る'
              }
              onPress={createZine}
              testID="group-photos-create-zine"
              variant={current ? 'secondary' : 'primary'}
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
// ZINE
// ---------------------------------------------------------------------------

export function ZinesPage({
  context,
  onOpen,
  onOpenGroup,
}: {
  context: GroupScreenContext;
  onOpen: (zine: GroupZine) => void;
  onOpenGroup: () => void;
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
          text="まだZINEがありません。「グループ」で写真をえらぶと、ZINEを作れます。"
        >
          <View style={groupStyles.emptyAction}>
            <DemoButton
              icon="grid"
              label="写真をえらぶ"
              onPress={onOpenGroup}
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
              .map((item, index) => (
                <FadeInView delay={Math.min(index * 60, 300)} key={item.zine.id}>
                  <ZineRow
                    item={item}
                    onPress={() => onOpen(item.zine)}
                    testID={`group-zine-${item.zine.status}`}
                    urls={urls}
                  />
                </FadeInView>
              ))}
          </View>
        ) : null,
      )}
      <LiveStatus live={live} testID="group-zines-live" />
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Invite (on the Group page)
// ---------------------------------------------------------------------------

function inviteBase() {
  if (typeof window === 'undefined' || !window.location || !window.location.origin) {
    return undefined;
  }
  return { origin: window.location.origin, pathname: window.location.pathname };
}

function InviteSection({
  api,
  groupId,
  groupName,
  onCopied,
}: {
  api: GroupApi;
  groupId: string;
  groupName: string;
  onCopied: () => void;
}) {
  const mountedRef = useMountedRef();
  const [inviteUrl, setInviteUrl] = useState<string | undefined>();
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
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
        onCopied();
      },
      () => {
        if (mountedRef.current) setCopyState('failed');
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
    <View style={demoStyles.section}>
      <Text accessibilityRole="header" style={groupStyles.sectionLabel}>
        招待
      </Text>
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
      {!canShare ? <DemoNotice>この環境では招待リンクを作れません。</DemoNotice> : null}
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
  );
}

// ---------------------------------------------------------------------------
// Group switcher (full screen)
// ---------------------------------------------------------------------------

export function GroupSwitcher({
  activeGroupId,
  api,
  ensureUrls,
  groups,
  onBack,
  onCreate,
  onSelect,
  urls,
}: {
  activeGroupId: string;
  api: GroupApi;
  ensureUrls: (paths: readonly string[]) => void;
  groups: readonly GroupSummary[];
  onBack: () => void;
  onCreate: () => void;
  onSelect: (groupId: string) => void;
  urls: PhotoUrls;
}) {
  // The icons are read again here: one may have changed since the app opened.
  const icons = useLiveData(async () => {
    const found = await api.listGroups();
    const paths = found.flatMap((group) => (group.iconPath ? [group.iconPath] : []));
    ensureUrls(paths);
    return new Map(found.map((group) => [group.id, group.iconPath]));
  }, 0);
  const iconUri = (group: GroupSummary) => {
    const path = icons.data ? icons.data.get(group.id) : group.iconPath;
    return path ? urls[path] : undefined;
  };
  return (
    <View style={demoStyles.screen} testID="group-switcher">
      <StatusBar style="dark" />
      <View style={groupStyles.readerHead}>
        <View style={groupStyles.readerBar}>
          <PressableScale
            accessibilityLabel="もどる"
            accessibilityRole="button"
            onPress={onBack}
            style={groupStyles.readerBack}
            testID="group-switcher-back"
          >
            <Icon color={ui.color.ink} name="back" size={24} />
          </PressableScale>
          <Text accessibilityRole="header" style={groupStyles.readerTitle}>
            グループ
          </Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={groupStyles.content}>
        <View accessibilityRole="list">
          {groups.map((group) => {
            const active = group.id === activeGroupId;
            return (
              <PressableScale
                accessibilityLabel={active ? `${group.name}、表示中` : group.name}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                key={group.id}
                onPress={() => onSelect(group.id)}
                pressedScale={0.98}
                style={groupStyles.switchRow}
                testID={`group-switch-${group.id}`}
              >
                <Avatar
                  name={group.name}
                  seed={group.id}
                  size={40}
                  uri={iconUri(group)}
                />
                <Text numberOfLines={2} style={groupStyles.switchName}>
                  {group.name}
                </Text>
                {active ? (
                  <View style={groupStyles.switchCurrent}>
                    <Icon color={ui.color.ink} name="check" size={18} strokeWidth={2.4} />
                    <Text style={groupStyles.zineMarkText}>表示中</Text>
                  </View>
                ) : null}
              </PressableScale>
            );
          })}
        </View>
        <View style={groupStyles.stack}>
          <DemoButton
            icon="plus"
            label="あたらしいグループをつくる"
            onPress={onCreate}
            testID="group-switcher-create"
            variant="primary"
          />
        </View>
        <Text style={[groupStyles.quietLine, groupStyles.switchNote]} testID="group-switcher-note">
          ほかのグループに入るには、そのグループの人から招待リンクをもらってください。
        </Text>
      </ScrollView>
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

const groupIcon = StyleSheet.create({
  link: { color: ui.color.accent, marginTop: 2, ...ui.type.bodyStrong },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14, marginTop: 16 },
  text: { flex: 1 },
});

const photoSheet = StyleSheet.create({
  add: { gap: 6, marginBottom: 8 },
  count: { flex: 1 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8 },
});
