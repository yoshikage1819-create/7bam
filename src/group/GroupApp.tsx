import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { demoStyles } from '../demo/demoUi';
import { FadeInView } from '../ui/kit';
import { GroupEditor } from './GroupEditor';
import { GroupReview } from './GroupReview';
import { JoinScreen, StartScreen } from './GroupOnboarding';
import {
  GroupReader,
  GroupTab,
  PhotosTab,
  TodayTab,
  ZinesTab,
  type GroupScreenContext,
} from './GroupScreens';
import { getGroupApi, type GroupApi } from './groupApi';
import { getFakeGroupApi } from './groupApiFake';
import type { GroupApiErrorCode, GroupSummary } from './groupApiMapping';
import { errorMessage, parseInviteToken } from './groupLogic';
import {
  ErrorView,
  GroupTabBar,
  LoadingView,
  errorCodeOf,
  groupStyles,
  mergePhotoUrls,
  type GroupTabItem,
  type PhotoUrls,
} from './groupUi';

type TabName = 'today' | 'photos' | 'zines' | 'group';

const tabItems: readonly GroupTabItem<TabName>[] = [
  { icon: 'sun', label: '今日', name: 'today' },
  { icon: 'grid', label: '写真', name: 'photos' },
  { icon: 'book', label: 'ZINE', name: 'zines' },
  { icon: 'users', label: 'グループ', name: 'group' },
];

type Route =
  | { name: TabName }
  | { name: 'editor'; zineId: string }
  | { name: 'review'; zineId: string }
  | { name: 'reader'; zineId: string };

type BootState =
  | { status: 'loading' }
  | { code: GroupApiErrorCode; status: 'error' }
  | { api: GroupApi; groups: GroupSummary[]; memberId: string; status: 'ready' };

const storedGroupKey = 'group-demo:selected-group';

function readInviteToken() {
  if (typeof window === 'undefined' || !window.location) return undefined;
  return parseInviteToken(window.location.search);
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

async function bootGroups() {
  // Preview mode runs on in-memory data; Expo inlines this literal access.
  const api =
    process.env.EXPO_PUBLIC_7BAM_APP_MODE === 'group-preview'
      ? getFakeGroupApi()
      : getGroupApi();
  const { memberId } = await api.ensureSession();
  const groups = await api.listGroups();
  return { api, groups, memberId };
}

export function GroupApp() {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [inviteToken, setInviteToken] = useState<string | undefined>(readInviteToken);
  const [selectedId, setSelectedId] = useState<string | undefined>(readStoredGroupId);

  useEffect(() => {
    let cancelled = false;
    bootGroups().then(
      (result) => {
        if (!cancelled) setBoot({ ...result, status: 'ready' });
      },
      (error: unknown) => {
        if (!cancelled) setBoot({ code: errorCodeOf(error), status: 'error' });
      },
    );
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

  // After joining or creating: load the list again and open that group. The
  // join / create itself already succeeded, so a failure here only needs a
  // reload, which finds the group.
  const enterGroup = async (groupId: string) => {
    if (boot.status !== 'ready') return;
    const { api, memberId } = boot;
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
    setInviteToken(undefined);
    clearInviteFromUrl();
  };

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
    return <StartScreen api={boot.api} onCreated={enterGroup} />;
  }

  const group = boot.groups.find((candidate) => candidate.id === selectedId) ?? boot.groups[0];

  return (
    <GroupHome
      api={boot.api}
      group={group}
      groups={boot.groups}
      key={group.id}
      memberId={boot.memberId}
      onSelectGroup={selectGroup}
    />
  );
}

function GroupHome({
  api,
  group,
  groups,
  memberId,
  onSelectGroup,
}: {
  api: GroupApi;
  group: GroupSummary;
  groups: readonly GroupSummary[];
  memberId: string;
  onSelectGroup: (groupId: string) => void;
}) {
  const [route, setRoute] = useState<Route>({ name: 'today' });
  const [urls, setUrls] = useState<PhotoUrls>({});
  const mountedRef = useRef(true);
  const groupId = group.id;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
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

  const context: GroupScreenContext = { api, ensureUrls, groupId, memberId, urls };

  const openReader = useCallback(
    (zineId: string) => setRoute({ name: 'reader', zineId }),
    [],
  );
  const openZines = useCallback(() => setRoute({ name: 'zines' }), []);

  if (route.name === 'editor') {
    const zineId = route.zineId;
    return (
      <GroupEditor
        context={context}
        key={zineId}
        onBack={openZines}
        onCompleted={() => openReader(zineId)}
        onOpenReview={() => setRoute({ name: 'review', zineId })}
        zineId={zineId}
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
        onBack={openZines}
        zineId={route.zineId}
      />
    );
  }

  const tab: TabName = route.name;

  return (
    <View style={demoStyles.screen} testID="group-app">
      <StatusBar style="dark" />
      <FadeInView distance={8} key={tab} style={groupStyles.body}>
        {tab === 'today' ? (
          <TodayTab
            context={context}
            groupName={group.name}
            onOpenGroup={() => setRoute({ name: 'group' })}
            onOpenPhotos={() => setRoute({ name: 'photos' })}
            timezone={group.timezone}
          />
        ) : null}
        {tab === 'photos' ? (
          <PhotosTab
            context={context}
            onOpenEditor={(zineId) => setRoute({ name: 'editor', zineId })}
            onOpenToday={() => setRoute({ name: 'today' })}
          />
        ) : null}
        {tab === 'zines' ? (
          <ZinesTab
            context={context}
            onOpen={(zine) =>
              setRoute(
                zine.status === 'completed'
                  ? { name: 'reader', zineId: zine.id }
                  : { name: 'editor', zineId: zine.id },
              )
            }
            onOpenPhotos={() => setRoute({ name: 'photos' })}
          />
        ) : null}
        {tab === 'group' ? (
          <GroupTab
            activeGroupId={groupId}
            context={context}
            groupName={group.name}
            groups={groups}
            onSelectGroup={onSelectGroup}
          />
        ) : null}
      </FadeInView>
      <GroupTabBar onSelect={(name) => setRoute({ name })} selected={tab} tabs={tabItems} />
    </View>
  );
}
