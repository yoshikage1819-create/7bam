import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { demoZineMaxPages } from '../demo/demoState';
import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { Icon } from '../ui/icons';
import { FadeInView, PressableScale, ui } from '../ui/kit';
import type { GroupMember } from './groupApiMapping';
import { avatarUriOf, defaultZineTitle, errorMessage, formatMonthDay, memberAvatarPaths } from './groupLogic';
import type { GroupScreenContext } from './GroupScreens';
import { splitByToday } from './groupTodayLogic';
import {
  EmptyState,
  ErrorView,
  LoadingView,
  PostTile,
  createUuid,
  errorCodeOf,
  groupStyles,
  useLiveData,
} from './groupUi';
import { roomInZine, toggleChoice } from './zinePickerLogic';

// A new ZINE, or more Pages for one that is being made.
export type PickerMode = { kind: 'create' } | { kind: 'add'; zineId: string };

function authorOf(members: readonly GroupMember[], memberId: string) {
  return members.find((member) => member.memberId === memberId);
}

// The one place where photos are chosen for a ZINE: every photo of the Group,
// by day, newest day first. Photos already in the ZINE are shown but not offered.
export function ZinePhotoPicker({
  context,
  mode,
  onBack,
  onDone,
}: {
  context: GroupScreenContext;
  mode: PickerMode;
  onBack: () => void;
  // The ZINE, and the index of the first Page that was just added.
  onDone: (zineId: string, firstNewPage: number) => void;
}) {
  const { api, ensureUrls, groupId, urls } = context;
  const zineId = mode.kind === 'add' ? mode.zineId : undefined;
  const live = useLiveData(async () => {
    const [today, posts, members, pages] = await Promise.all([
      api.getToday(groupId),
      api.listPosts(groupId),
      api.listMembers(groupId),
      zineId ? api.listZinePages(zineId) : Promise.resolve([]),
    ]);
    ensureUrls([...posts.map((post) => post.objectPath), ...memberAvatarPaths(members)]);
    return { inZine: new Set(pages.map((page) => page.postId)), members, posts, today };
  }, 0);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  // One id per choice, so pressing again after a lost reply cannot make a twin.
  const newZineRef = useRef<{ id: string; key: string } | undefined>(undefined);

  const title = mode.kind === 'create' ? 'あたらしいZINE' : 'ZINEに写真を追加';
  const head = (
    <View style={groupStyles.readerHead}>
      <View style={groupStyles.readerBar}>
        <PressableScale
          accessibilityLabel="もどる"
          accessibilityRole="button"
          onPress={onBack}
          style={groupStyles.readerBack}
          testID="group-picker-back"
        >
          <Icon color={ui.color.ink} name="back" size={24} />
        </PressableScale>
        <Text accessibilityRole="header" style={groupStyles.readerTitle}>
          {title}
        </Text>
      </View>
    </View>
  );

  if (live.status === 'loading') {
    return (
      <View style={demoStyles.screen} testID="group-picker">
        {head}
        <LoadingView label="写真を読みこんでいます" shape="grid" testID="group-picker-loading" />
      </View>
    );
  }
  if (!live.data) {
    return (
      <View style={demoStyles.screen} testID="group-picker">
        {head}
        <ErrorView
          message={errorMessage(live.errorCode, 'load')}
          onRetry={live.refresh}
          testID="group-picker-error"
        />
      </View>
    );
  }

  const { inZine, members, posts, today } = live.data;
  const room = roomInZine(inZine.size, demoZineMaxPages);
  // Drop choices whose post is gone or has meanwhile gone into the ZINE.
  const picked = chosen.filter(
    (id) => !inZine.has(id) && posts.some((post) => post.id === id),
  );
  const full = picked.length >= room;
  const split = splitByToday(posts, today);
  const days = [
    ...(split.today.length > 0 ? [{ date: today, posts: split.today }] : []),
    ...split.earlier,
  ];

  const toggle = (postId: string) => {
    setMessage(undefined);
    setChosen(toggleChoice(picked, postId, room));
  };

  const finish = () => {
    if (working || picked.length === 0) return;
    setWorking(true);
    setMessage(undefined);
    if (mode.kind === 'add') {
      const before = inZine.size;
      api.addZinePages(mode.zineId, picked).then(
        () => {
          if (!mountedRef.current) return;
          setWorking(false);
          onDone(mode.zineId, before);
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          setWorking(false);
          setMessage(errorMessage(errorCodeOf(error), 'add-pages'));
          void live.reload();
        },
      );
      return;
    }
    const key = `${groupId}:${picked.join(',')}`;
    if (newZineRef.current?.key !== key) newZineRef.current = { id: createUuid(), key };
    api.createZine(groupId, defaultZineTitle(today), picked, newZineRef.current.id).then(
      (createdId) => {
        newZineRef.current = undefined;
        if (!mountedRef.current) return;
        setWorking(false);
        onDone(createdId, 0);
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setWorking(false);
        setMessage(errorMessage(errorCodeOf(error), 'zine'));
      },
    );
  };

  return (
    <View style={demoStyles.screen} testID="group-picker">
      <StatusBar style="dark" />
      {head}
      <View style={groupStyles.body}>
        <ScrollView
          contentContainerStyle={[
            groupStyles.content,
            picked.length > 0 ? groupStyles.contentWithDock : null,
          ]}
        >
          {posts.length === 0 ? (
            <EmptyState
              icon="grid"
              text="まだ写真がありません。カメラから投稿すると、ここでえらべます。"
            />
          ) : room === 0 ? (
            <DemoNotice testID="group-picker-full">
              このZINEは、もう{demoZineMaxPages}ページあります。
            </DemoNotice>
          ) : (
            <Text style={groupStyles.screenIntro} testID="group-picker-intro">
              ページにしたい順に、写真をえらんでください（あと{room}枚まで）。
            </Text>
          )}
          {days.map((day) => (
            <View key={day.date} style={demoStyles.section} testID="group-picker-day">
              <Text accessibilityRole="header" style={groupStyles.dateHeading}>
                {day.date === today ? `今日・${formatMonthDay(day.date)}` : formatMonthDay(day.date)}
              </Text>
              <View style={groupStyles.grid}>
                {day.posts.map((post) => {
                  const author = authorOf(members, post.authorId);
                  if (inZine.has(post.id)) {
                    return (
                      <PostTile
                        authorAvatarUri={avatarUriOf(author, urls)}
                        authorName={author?.displayName}
                        footer={<Text style={styles.inZine}>追加ずみ</Text>}
                        key={post.id}
                        post={post}
                        url={urls[post.objectPath]}
                      />
                    );
                  }
                  const order = picked.indexOf(post.id);
                  return (
                    <PostTile
                      authorAvatarUri={avatarUriOf(author, urls)}
                      authorName={author?.displayName}
                      disabled={order < 0 && full}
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
        </ScrollView>
        {picked.length > 0 ? (
          <FadeInView distance={16} style={groupStyles.actionDock}>
            <View style={groupStyles.actionBar} testID="group-picker-actions">
              <View style={styles.dockHead}>
                <Text accessibilityLiveRegion="polite" style={[groupStyles.actionCount, styles.count]}>
                  {picked.length}枚えらんでいます{full ? '（ここまで）' : ''}
                </Text>
                <DemoButton
                  disabled={working}
                  label="えらびなおす"
                  onPress={() => setChosen([])}
                  testID="group-picker-clear"
                  variant="quiet"
                />
              </View>
              {message ? (
                <DemoNotice role="alert" testID="group-picker-error-message">
                  {message}
                </DemoNotice>
              ) : null}
              <DemoButton
                disabled={working}
                icon={mode.kind === 'add' ? 'plus' : 'book'}
                label={
                  mode.kind === 'add'
                    ? working
                      ? '追加しています'
                      : `${picked.length}枚をZINEに追加する`
                    : working
                      ? 'ZINEを作っています'
                      : 'この順でZINEを作る'
                }
                onPress={finish}
                testID="group-picker-done"
                variant="primary"
              />
            </View>
          </FadeInView>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  count: { flex: 1 },
  dockHead: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  inZine: { ...ui.type.caption, color: ui.color.inkMuted, marginTop: 2 },
});
