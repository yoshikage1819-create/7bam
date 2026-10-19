import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { demoStyles } from '../demo/demoUi';
import { SignInScreen } from './GroupAuth';
import { CameraPage } from './GroupCamera';
import { PostLayerEditor } from './PostLayerEditor';
import { GroupEditor } from './GroupEditor';
import { NotificationsScreen, useNotifications } from './GroupNotifications';
import { GroupReview } from './GroupReview';
import { JoinScreen, StartScreen } from './GroupOnboarding';
import { ProfilePage } from './GroupProfile';
import {
  GroupPage,
  GroupReader,
  GroupSwitcher,
  ZinesPage,
  type GroupScreenContext,
} from './GroupScreens';
import { FeedPage } from './GroupToday';
import { getGroupApi, type GroupApi } from './groupApi';
import { getFakeGroupApi } from './groupApiFake';
import type { GroupApiErrorCode, GroupNotification, GroupSummary } from './groupApiMapping';
import { errorMessage, parseInviteToken } from './groupLogic';
import { HomeScreenGuide } from './HomeScreenGuide';
import {
  guidePlatform,
  parseInviteInput,
  parseStoredInvites,
  rememberInvite,
  type GuidePlatform,
} from './homeScreenGuideLogic';
import { readPushEnvironment } from './pushClient';
import {
  ErrorView,
  LoadingView,
  PagerShell,
  errorCodeOf,
  groupStyles,
  mergePhotoUrls,
  type PagerItem,
  type PhotoUrls,
} from './groupUi';
import { unifyOldIcon } from './unifyIcon';
import { ZinePhotoPicker, type PickerMode } from './ZinePhotoPicker';
import {
  ChatScreen,
  ChatsScreen,
  useGroupChats,
  type ChatGroup,
  type ChatReplyTarget,
} from './GroupChat';

// The main pages, in swipe order: Camera, Feed, Group, ZINE, Profile. The app
// opens on the Feed; the Camera is one swipe to its left. The Feed is private:
// only the photos of the viewer's own Groups. A public Feed stays off.
const cameraPage = 0;
const feedPage = 1;
const groupPage = 2;
const zinesPage = 3;

type Route =
  | { name: 'pager' }
  | { name: 'editor'; startPage?: number; zineId: string }
  | { name: 'layer'; groupId: string; postId: string }
  | { name: 'picker'; mode: PickerMode }
  | { name: 'review'; zineId: string }
  | { name: 'reader'; zineId: string }
  | { name: 'notifications' }
  | { name: 'chats' }
  | { group: ChatGroup; name: 'chat'; replyTo?: ChatReplyTarget }
  | { name: 'switcher' }
  | { name: 'create' };

type BootState =
  | { status: 'loading' }
  | { code: GroupApiErrorCode; status: 'error' }
  | { api: GroupApi; returningGuest: boolean; status: 'signed-out' }
  | { api: GroupApi; groups: GroupSummary[]; memberId: string; status: 'ready' };

const storedGroupKey = 'group-demo:selected-group';
const pendingInviteKey = 'group-demo:pending-invite';
const usedInvitesKey = 'group-demo:used-invites';

function readStorage(key: string) {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | undefined) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Remembering invites is a convenience only.
  }
}

// The invite in the address, or one this browser kept from an earlier visit
// (an Android Home Screen app shares the browser's storage). An invite already
// used or set aside here is not offered again: a Home Screen app may open at
// the invite link every time.
function readInviteToken() {
  if (typeof window === 'undefined' || !window.location) return undefined;
  const used = parseStoredInvites(readStorage(usedInvitesKey));
  const fromUrl = parseInviteToken(window.location.search);
  if (fromUrl && !used.includes(fromUrl)) {
    writeStorage(pendingInviteKey, fromUrl);
    return fromUrl;
  }
  const pending = parseInviteInput(readStorage(pendingInviteKey) ?? '');
  return pending && !used.includes(pending) ? pending : undefined;
}

function setInviteAside(token: string | undefined) {
  if (token) {
    const used = parseStoredInvites(readStorage(usedInvitesKey));
    writeStorage(usedInvitesKey, JSON.stringify(rememberInvite(used, token)));
  }
  writeStorage(pendingInviteKey, undefined);
}

// A phone that opened the page in its browser, not from the Home Screen.
function readGuidePlatform(): GuidePlatform | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const environment = readPushEnvironment();
  if (environment.isStandalone) return undefined;
  return guidePlatform(navigator.userAgent, navigator.maxTouchPoints);
}

function clearInviteFromUrl() {
  try {
    if (typeof window !== 'undefined' && window.history && window.location) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.hash}`,
      );
    }
  } catch {
    // The address bar keeps the old link; the invite itself is unaffected.
  }
}

function readStoredGroupId() {
  try {
    return typeof localStorage === 'undefined'
      ? undefined
      : (localStorage.getItem(storedGroupKey) ?? undefined);
  } catch {
    return undefined;
  }
}

function storeGroupId(groupId: string) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(storedGroupKey, groupId);
  } catch {
    // Remembering the group is a convenience only.
  }
}

function forgetGroupId() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(storedGroupKey);
  } catch {
    // Nothing was remembered, or it cannot be changed; the next sign-in picks again.
  }
}

function pickApi() {
  // Preview mode runs on in-memory data; Expo inlines this literal access.
  return process.env.EXPO_PUBLIC_7BAM_APP_MODE === 'group-preview'
    ? getFakeGroupApi()
    : getGroupApi();
}

async function bootGroups(api: GroupApi) {
  const { memberId } = await api.ensureSession();
  const groups = await api.listGroups();
  return { api, groups, memberId };
}

// Someone who started without an email exists only in one browser. Where
// guests are not allowed they are asked for an address first; adding it keeps
// their Groups.
async function needsEmail(api: GroupApi) {
  if (allowGuest) return false;
  const state = await api.getAuthState();
  return state.status === 'signed-in' && state.guest;
}

// Guests (no email) are only allowed where the build says so; the preview
// always allows them. Expo inlines both literal accesses.
const allowGuest =
  process.env.EXPO_PUBLIC_7BAM_ALLOW_GUEST === '1' ||
  process.env.EXPO_PUBLIC_7BAM_APP_MODE === 'group-preview';

export function GroupApp() {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [inviteToken, setInviteToken] = useState<string | undefined>(readInviteToken);
  const [selectedId, setSelectedId] = useState<string | undefined>(readStoredGroupId);
  const [guidePlatformNow] = useState(readGuidePlatform);
  const [guideDismissed, setGuideDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const api = pickApi();
    needsEmail(api)
      .then((guest) => {
        if (guest) {
          if (!cancelled) setBoot({ api, returningGuest: true, status: 'signed-out' });
          return undefined;
        }
        return bootGroups(api).then((result) => {
          if (!cancelled) setBoot({ ...result, status: 'ready' });
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const code = errorCodeOf(error);
        // Nobody is signed in: the sign-in screen, then boot again.
        setBoot(
          code === 'SIGNED_OUT'
            ? { api, returningGuest: false, status: 'signed-out' }
            : { code, status: 'error' },
        );
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retryBoot = () => {
    setBoot({ status: 'loading' });
    setAttempt((value) => value + 1);
  };

  const selectGroup = useCallback((groupId: string) => {
    setSelectedId(groupId);
    storeGroupId(groupId);
  }, []);

  // After signing out the next person starts without a remembered group.
  const handleSignedOut = () => {
    forgetGroupId();
    setSelectedId(undefined);
    retryBoot();
  };

  // After joining or creating: load the list again and open that group. The
  // join / create itself already succeeded, so a failure here only needs a
  // reload, which finds the group.
  const enterGroup = async (groupId: string) => {
    if (boot.status !== 'ready') return;
    const { api, memberId } = boot;
    setInviteAside(inviteToken);
    try {
      const groups = await api.listGroups();
      selectGroup(groupId);
      setInviteToken(undefined);
      clearInviteFromUrl();
      setBoot({ api, groups, memberId, status: 'ready' });
    } catch (error) {
      setInviteToken(undefined);
      clearInviteFromUrl();
      selectGroup(groupId);
      setBoot({ code: errorCodeOf(error), status: 'error' });
    }
  };

  const skipInvite = () => {
    setInviteAside(inviteToken);
    setInviteToken(undefined);
    clearInviteFromUrl();
  };

  // An invite link pasted by hand, for a Home Screen app that opened without it.
  const openPastedInvite = (token: string) => setInviteToken(token);

  if (boot.status === 'loading') {
    return <LoadingView label="読みこんでいます" testID="group-loading" />;
  }

  if (boot.status === 'error') {
    return (
      <View style={[demoStyles.screen, groupStyles.centered]}>
        <ErrorView
          message={errorMessage(boot.code, 'load')}
          onRetry={retryBoot}
          testID="group-boot-error"
        />
      </View>
    );
  }

  if (boot.status === 'signed-out') {
    // First visit on a phone's browser: the Home Screen comes first.
    if (guidePlatformNow && !guideDismissed && !boot.returningGuest) {
      return (
        <HomeScreenGuide
          invited={inviteToken !== undefined}
          onContinue={() => setGuideDismissed(true)}
          platform={guidePlatformNow}
        />
      );
    }
    // The invite token stays in state, so the Join screen follows the sign-in.
    return (
      <SignInScreen
        allowGuest={allowGuest}
        api={boot.api}
        invited={inviteToken !== undefined}
        onSignedIn={retryBoot}
        returningGuest={boot.returningGuest}
      />
    );
  }

  if (inviteToken) {
    return (
      <JoinScreen
        api={boot.api}
        onJoined={enterGroup}
        onSkip={skipInvite}
        token={inviteToken}
      />
    );
  }

  if (boot.groups.length === 0) {
    return <StartScreen api={boot.api} onCreated={enterGroup} onInvite={openPastedInvite} />;
  }

  const group = boot.groups.find((candidate) => candidate.id === selectedId) ?? boot.groups[0];

  return (
    <GroupHome
      api={boot.api}
      group={group}
      groups={boot.groups}
      memberId={boot.memberId}
      onCreated={enterGroup}
      onSelectGroup={selectGroup}
      onSignedOut={handleSignedOut}
    />
  );
}

function chatGroupOf(group: GroupSummary): ChatGroup {
  return { id: group.id, name: group.name, ...(group.iconPath ? { iconPath: group.iconPath } : {}) };
}

function GroupHome({
  api,
  group,
  groups,
  memberId,
  onCreated,
  onSelectGroup,
  onSignedOut,
}: {
  api: GroupApi;
  group: GroupSummary;
  groups: readonly GroupSummary[];
  memberId: string;
  onCreated: (groupId: string) => Promise<void>;
  onSelectGroup: (groupId: string) => void;
  onSignedOut: () => void;
}) {
  const [route, setRoute] = useState<Route>({ name: 'pager' });
  const [page, setPage] = useState(feedPage);
  const [urls, setUrls] = useState<PhotoUrls>({});
  // Part of the Feed's key: a photo posted from the Camera reloads it.
  const [feedVersion, setFeedVersion] = useState(0);
  const mountedRef = useRef(true);
  const groupId = group.id;
  const notifications = useNotifications(api);
  const chats = useGroupChats(api);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Notifications are read again when the app is opened again.
  const reloadRef = useRef(notifications.reload);
  useEffect(() => {
    reloadRef.current = notifications.reload;
  });
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') reloadRef.current();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Photos need signed URLs; tiles show a placeholder until theirs arrives.
  const ensureUrls = useCallback(
    (paths: readonly string[]) => {
      if (paths.length === 0) return;
      api.getPhotoUrls(paths).then(
        (found) => {
          if (mountedRef.current) setUrls((previous) => mergePhotoUrls(previous, found));
        },
        () => {
          // Tiles keep their placeholder; the next reload asks again.
        },
      );
    },
    [api],
  );

  // An icon set before "one icon per person" lives in one Group only: it is
  // made the person's icon everywhere, starting with the Group on screen.
  const unifyStartedRef = useRef(false);
  useEffect(() => {
    if (unifyStartedRef.current) return;
    unifyStartedRef.current = true;
    const others = groups.map((candidate) => candidate.id).filter((id) => id !== groupId);
    unifyOldIcon(api, [groupId, ...others], memberId).then(
      (path) => {
        if (path) ensureUrls([path]);
      },
      () => {
        // The icons stay as they were; the next start tries again.
      },
    );
  }, [api, ensureUrls, groupId, groups, memberId]);

  const context: GroupScreenContext = { api, ensureUrls, groupId, memberId, urls };

  const toPages = () => setRoute({ name: 'pager' });
  const openEditor = (zineId: string, startPage?: number) =>
    setRoute({ name: 'editor', startPage, zineId });
  const openPicker = (mode: PickerMode) => setRoute({ name: 'picker', mode });
  // A finished ZINE is read from the ZINE page, which is where Back returns.
  const openReader = (zineId: string) => {
    setPage(zinesPage);
    setRoute({ name: 'reader', zineId });
  };
  const openGroupPage = () => setPage(groupPage);
  const openNotifications = () => {
    notifications.reload();
    setRoute({ name: 'notifications' });
  };

  const openNotification = (notification: GroupNotification) => {
    const known = groups.some((candidate) => candidate.id === notification.groupId);
    if (known) onSelectGroup(notification.groupId);
    if (known && notification.kind === 'zine_completed' && notification.zineId) {
      openReader(notification.zineId);
    } else if (known && notification.kind === 'zine_created' && notification.zineId) {
      setPage(zinesPage);
      openEditor(notification.zineId);
    } else {
      setPage(feedPage);
      toPages();
    }
  };

  if (route.name === 'editor') {
    const zineId = route.zineId;
    return (
      <GroupEditor
        context={context}
        initialPage={route.startPage}
        key={zineId}
        onAddPhotos={() => openPicker({ kind: 'add', zineId })}
        onBack={toPages}
        onCompleted={() => openReader(zineId)}
        onOpenReview={() => setRoute({ name: 'review', zineId })}
        zineId={zineId}
      />
    );
  }
  if (route.name === 'picker') {
    const { mode } = route;
    return (
      <ZinePhotoPicker
        context={context}
        mode={mode}
        onBack={() => (mode.kind === 'add' ? openEditor(mode.zineId) : toPages())}
        onDone={(zineId, firstNewPage) => {
          setPage(zinesPage);
          openEditor(zineId, firstNewPage);
        }}
      />
    );
  }
  if (route.name === 'layer') {
    return (
      <PostLayerEditor
        context={{ ...context, groupId: route.groupId }}
        key={route.postId}
        onBack={(saved) => {
          if (saved) setFeedVersion((value) => value + 1);
          toPages();
        }}
        postId={route.postId}
      />
    );
  }
  if (route.name === 'review') {
    const zineId = route.zineId;
    return (
      <GroupReview
        context={context}
        key={zineId}
        onBack={() => setRoute({ name: 'editor', zineId })}
        onCompleted={() => openReader(zineId)}
        zineId={zineId}
      />
    );
  }

  if (route.name === 'reader') {
    return (
      <GroupReader
        context={context}
        key={route.zineId}
        onBack={toPages}
        zineId={route.zineId}
      />
    );
  }

  if (route.name === 'notifications') {
    return (
      <NotificationsScreen
        notifications={notifications}
        onBack={toPages}
        onOpen={openNotification}
      />
    );
  }

  if (route.name === 'chats') {
    return (
      <ChatsScreen
        chats={chats}
        context={context}
        onBack={toPages}
        onOpen={(chatGroup) => setRoute({ group: chatGroup, name: 'chat' })}
      />
    );
  }

  if (route.name === 'chat') {
    // Opened from a photo, or with only one Group: back to the Feed.
    const toList = route.replyTo === undefined && groups.length > 1;
    return (
      <ChatScreen
        context={context}
        group={route.group}
        key={route.group.id}
        onBack={() => {
          chats.reload();
          if (toList) setRoute({ name: 'chats' });
          else toPages();
        }}
        onRead={chats.reload}
        replyTo={route.replyTo}
      />
    );
  }

  if (route.name === 'switcher') {
    return (
      <GroupSwitcher
        activeGroupId={groupId}
        api={api}
        ensureUrls={ensureUrls}
        groups={groups}
        urls={urls}
        onBack={toPages}
        onCreate={() => setRoute({ name: 'create' })}
        onSelect={(selectedGroupId) => {
          onSelectGroup(selectedGroupId);
          openGroupPage();
          toPages();
        }}
      />
    );
  }

  if (route.name === 'create') {
    return (
      <StartScreen
        api={api}
        onBack={() => setRoute({ name: 'switcher' })}
        onCreated={async (createdGroupId) => {
          await onCreated(createdGroupId);
          openGroupPage();
          toPages();
        }}
      />
    );
  }

  const items: readonly PagerItem[] = [
    {
      dotTestID: 'group-dot-camera',
      icon: 'camera',
      label: 'カメラ',
      node: ({ active }) => (
        <CameraPage
          active={active}
          context={context}
          groups={groups}
          onPosted={() => {
            // The Feed shows every Group, so the Group on screen stays as it is.
            setFeedVersion((value) => value + 1);
            setPage(feedPage);
          }}
          timezone={group.timezone}
        />
      ),
    },
    {
      dotTestID: 'group-dot-feed',
      label: 'フィード',
      node: (
        <FeedPage
          context={context}
          groups={groups}
          key={feedVersion}
          messagesUnread={chats.unread}
          onOpenCamera={() => setPage(cameraPage)}
          onOpenMessages={() => {
            // With one Group there is one chat: open it straight away.
            const only = groups.length === 1 ? groups[0] : undefined;
            setRoute(only ? { group: chatGroupOf(only), name: 'chat' } : { name: 'chats' });
          }}
          onReply={(authorName, post) => {
            const postGroup = groups.find((candidate) => candidate.id === post.groupId);
            if (!postGroup) return;
            setRoute({
              group: chatGroupOf(postGroup),
              name: 'chat',
              replyTo: {
                authorId: post.authorId,
                authorName,
                objectPath: post.objectPath,
                postId: post.id,
              },
            });
          }}
          onOpenGroup={openGroupPage}
          onOpenLayer={(postId, postGroupId) =>
            setRoute({ groupId: postGroupId, name: 'layer', postId })
          }
          onOpenNotifications={openNotifications}
          timezone={group.timezone}
          unread={notifications.unread}
        />
      ),
    },
    {
      dotTestID: 'group-dot-group',
      label: 'グループ',
      node: (
        <GroupPage
          context={context}
          groupName={group.name}
          onCreateZine={() => openPicker({ kind: 'create' })}
          onOpenCamera={() => setPage(cameraPage)}
          onOpenEditor={openEditor}
          onOpenSwitcher={() => setRoute({ name: 'switcher' })}
        />
      ),
    },
    {
      dotTestID: 'group-dot-zines',
      label: 'ZINE',
      node: (
        <ZinesPage
          context={context}
          onCreate={() => openPicker({ kind: 'create' })}
          onOpen={(zine) => (zine.status === 'completed' ? openReader(zine.id) : openEditor(zine.id))}
        />
      ),
    },
    {
      dotTestID: 'group-dot-profile',
      label: 'プロフィール',
      node: <ProfilePage context={context} onSignedOut={onSignedOut} />,
    },
  ];

  return (
    <View style={demoStyles.screen} testID="group-app">
      <StatusBar style="dark" />
      {/* Keyed by the Group, so switching starts every page on that Group's data. */}
      <PagerShell
        homeIndex={feedPage}
        items={items}
        key={groupId}
        onChange={setPage}
        page={page}
      />
    </View>
  );
}
