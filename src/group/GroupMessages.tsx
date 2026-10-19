// Messages between two people about a post, as in setlog or Snapchat: a
// conversation starts as a reply to someone's photo, and the photo stays with
// the message. Text and emoji only; nothing disappears; the sender is never
// told whether a message was read. Only people who share a Group can write.
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { Avatar, FadeImage, FadeInView, PressableScale, Skeleton, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import type { DmMessage, DmPost, DmThread } from './groupApiMapping';
import { errorMessage } from './groupLogic';
import { formatRelativeTime } from './groupNotificationLogic.ts';
import type { GroupScreenContext } from './GroupScreens';
import { createUuid, errorCodeOf, ErrorView, LoadingView, useLiveData } from './groupUi';

const { space } = prototypeTokens;

const threadsIntervalMs = 30_000;
const chatIntervalMs = 5_000;
export const dmMaxLength = 500;

// The person on the other side.
export type DmPartner = { avatarPath?: string; id: string; name: string };
// The photo a new message answers.
export type DmReplyTarget = { groupId: string; objectPath: string; postId: string };

export type DmThreadsState = {
  failed: boolean;
  reload: () => void;
  // undefined until the first load finishes.
  threads: readonly DmThread[] | undefined;
  unread: boolean;
};

// Loads on mount, every 30 seconds while the page is visible, when the page
// comes back to the front, and on demand. A failed reload keeps the last list.
export function useDmThreads(api: GroupApi): DmThreadsState {
  const [loaded, setLoaded] = useState<{ failed: boolean; threads?: readonly DmThread[] }>({
    failed: false,
  });
  const mountedRef = useRef(true);
  const requestRef = useRef(0);

  const load = useCallback(() => {
    requestRef.current += 1;
    const request = requestRef.current;
    api.listDmThreads().then(
      (threads) => {
        if (mountedRef.current && request === requestRef.current) setLoaded({ failed: false, threads });
      },
      () => {
        if (mountedRef.current && request === requestRef.current) {
          setLoaded((previous) => ({ ...previous, failed: true }));
        }
      },
    );
  }, [api]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      load();
    }, threadsIntervalMs);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') load();
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      mountedRef.current = false;
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [load]);

  const unread = loaded.threads?.some((thread) => thread.unread) ?? false;
  return useMemo(
    () => ({ failed: loaded.failed, reload: load, threads: loaded.threads, unread }),
    [load, loaded.failed, loaded.threads, unread],
  );
}

function useNowMs(): number {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return nowMs;
}

function ScreenBar({ children, onBack, testID }: { children: React.ReactNode; onBack: () => void; testID: string }) {
  return (
    <View style={styles.bar}>
      <PressableScale
        accessibilityLabel="もどる"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.back}
        testID={testID}
      >
        <Icon color={ui.color.ink} name="back" size={24} />
      </PressableScale>
      {children}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The list of conversations
// ---------------------------------------------------------------------------

function ThreadRow({
  nowMs,
  onOpen,
  thread,
  urls,
}: {
  nowMs: number;
  onOpen: () => void;
  thread: DmThread;
  urls: GroupScreenContext['urls'];
}) {
  const when = formatRelativeTime(thread.lastAt, nowMs);
  const last = `${thread.lastFromMe ? 'あなた：' : ''}${thread.lastBody}`;
  const photo = thread.post?.objectPath ? urls[thread.post.objectPath] : undefined;
  return (
    <PressableScale
      accessibilityHint="会話をひらきます。"
      accessibilityLabel={`${thread.unread ? '新着 ' : ''}${thread.otherName}さん。${last}。${when}`}
      accessibilityRole="button"
      onPress={onOpen}
      pressedScale={0.99}
      style={styles.threadRow}
      testID="group-dm-thread"
    >
      <Avatar
        name={thread.otherName}
        seed={thread.otherId}
        size={48}
        uri={thread.otherAvatarPath ? urls[thread.otherAvatarPath] : undefined}
      />
      <View style={styles.threadText}>
        <Text numberOfLines={1} style={thread.unread ? styles.threadNameNew : styles.threadName}>
          {thread.otherName}
        </Text>
        <Text numberOfLines={1} style={thread.unread ? styles.threadLastNew : styles.threadLast}>
          {last}
        </Text>
        {when ? <Text style={styles.threadWhen}>{when}</Text> : null}
      </View>
      {thread.post ? (
        <View style={styles.threadPhoto}>
          {photo ? <FadeImage style={styles.fill} uri={photo} /> : <Skeleton style={styles.fill} />}
        </View>
      ) : null}
      {/* The dot and the heavier text both say "new": never colour alone. */}
      <View accessible={false} style={styles.dotColumn}>
        {thread.unread ? <View style={styles.dot} testID="group-dm-thread-new" /> : null}
      </View>
    </PressableScale>
  );
}

export function MessagesScreen({
  context,
  onBack,
  onOpen,
  threads: state,
}: {
  context: GroupScreenContext;
  onBack: () => void;
  onOpen: (partner: DmPartner) => void;
  threads: DmThreadsState;
}) {
  const { ensureUrls, urls } = context;
  const nowMs = useNowMs();
  const { failed, reload, threads } = state;

  const paths = (threads ?? []).flatMap((thread) => [
    ...(thread.otherAvatarPath ? [thread.otherAvatarPath] : []),
    ...(thread.post?.objectPath ? [thread.post.objectPath] : []),
  ]);
  const pathKey = paths.join(',');
  useEffect(() => {
    if (pathKey) ensureUrls(pathKey.split(','));
  }, [ensureUrls, pathKey]);
  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <View style={demoStyles.screen} testID="group-dms">
      <StatusBar style="dark" />
      <ScreenBar onBack={onBack} testID="group-dms-back">
        <Text accessibilityRole="header" style={styles.barTitle}>
          メッセージ
        </Text>
      </ScreenBar>
      <ScrollView contentContainerStyle={styles.content} style={demoStyles.screen}>
        {failed ? (
          <View style={styles.failed} testID="group-dms-failed">
            <DemoNotice role="alert">メッセージを読みこめませんでした。</DemoNotice>
            <View style={demoStyles.row}>
              <DemoButton icon="refresh" label="もう一度読みこむ" onPress={reload} testID="group-dms-retry" />
            </View>
          </View>
        ) : null}
        {threads === undefined ? (
          failed ? null : (
            <View
              accessibilityLabel="メッセージを読みこんでいます"
              accessibilityRole="progressbar"
              accessible
              style={styles.loading}
            >
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} style={styles.loadingRow} />
              ))}
            </View>
          )
        ) : threads.length === 0 ? (
          <FadeInView style={styles.empty} testID="group-dms-empty">
            <Icon color={ui.color.inkSoft} name="chat" size={32} />
            <Text style={styles.emptyText}>
              まだメッセージはありません。フィードの写真の「返信」から、撮った人と2人だけで話せます。
            </Text>
          </FadeInView>
        ) : (
          <View testID="group-dms-list">
            {threads.map((thread) => (
              <ThreadRow
                key={thread.otherId}
                nowMs={nowMs}
                onOpen={() =>
                  onOpen({
                    id: thread.otherId,
                    name: thread.otherName,
                    ...(thread.otherAvatarPath ? { avatarPath: thread.otherAvatarPath } : {}),
                  })
                }
                thread={thread}
                urls={urls}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// One conversation
// ---------------------------------------------------------------------------

function PostPhoto({ post, urls, size }: { post: DmPost; size: 'large' | 'small'; urls: GroupScreenContext['urls'] }) {
  const uri = post.objectPath ? urls[post.objectPath] : undefined;
  const style = size === 'large' ? styles.postPhotoLarge : styles.postPhotoSmall;
  if (post.removed || !post.objectPath) {
    return (
      <View style={[style, styles.postRemoved]} testID="group-dm-post-removed">
        <Text style={styles.postRemovedText}>取り下げられた写真</Text>
      </View>
    );
  }
  return (
    <View accessibilityLabel="返信した写真" accessibilityRole="image" accessible style={style}>
      {uri ? <FadeImage style={styles.fill} uri={uri} /> : <Skeleton style={styles.fill} />}
    </View>
  );
}

// A message on screen; pending ones were sent from here and wait for the server.
type ShownMessage = DmMessage & { pending?: boolean };

function Bubble({ message, urls }: { message: ShownMessage; urls: GroupScreenContext['urls'] }) {
  const mine = message.fromMe;
  return (
    <View style={[styles.bubbleRow, mine ? styles.bubbleRowMine : null]} testID={mine ? 'group-dm-mine' : 'group-dm-theirs'}>
      {message.post ? (
        <View style={[styles.replyTo, mine ? styles.replyToMine : null]}>
          <Text style={styles.replyLabel}>{mine ? '写真に返信しました' : 'あなたの写真への返信'}</Text>
          <PostPhoto post={message.post} size="large" urls={urls} />
        </View>
      ) : null}
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs, message.pending ? styles.pending : null]}>
        <Text selectable style={mine ? styles.bubbleTextMine : styles.bubbleText}>
          {message.body}
        </Text>
      </View>
    </View>
  );
}

export function ChatScreen({
  context,
  onBack,
  onRead,
  partner,
  replyTo,
}: {
  context: GroupScreenContext;
  onBack: () => void;
  // Called after the conversation was marked read, so dots can update.
  onRead: () => void;
  partner: DmPartner;
  // The photo this visit started from; it goes with the next message.
  replyTo?: DmReplyTarget;
}) {
  const { api, ensureUrls, urls } = context;
  const live = useLiveData(async () => {
    const messages = await api.listDmMessages(partner.id);
    ensureUrls([
      ...messages.flatMap((message) => (message.post?.objectPath ? [message.post.objectPath] : [])),
      ...(partner.avatarPath ? [partner.avatarPath] : []),
    ]);
    return messages;
  }, chatIntervalMs);
  const replyPath = replyTo?.objectPath;
  useEffect(() => {
    if (replyPath) ensureUrls([replyPath]);
  }, [ensureUrls, replyPath]);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Whatever they sent is read once it is on screen.
  const theirCount = live.data?.filter((message) => !message.fromMe).length ?? 0;
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  });
  useEffect(() => {
    if (theirCount === 0) return;
    api.markDmRead(partner.id).then(
      () => onReadRef.current(),
      () => undefined,
    );
  }, [api, partner.id, theirCount]);

  const [draft, setDraft] = useState('');
  const [attached, setAttached] = useState<DmReplyTarget | undefined>(replyTo);
  const [pending, setPending] = useState<ShownMessage | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  // One id per text, so pressing again after a lost reply cannot send it twice.
  const sendRef = useRef<{ id: string; key: string } | undefined>(undefined);
  const scrollRef = useRef<ScrollView>(null);

  const loaded = live.data ?? [];
  const shown: ShownMessage[] =
    pending && !loaded.some((item) => item.id === pending.id) ? [...loaded, pending] : loaded;
  // A conversation begins as a reply to a photo.
  const needsPhoto = loaded.length === 0 && !attached;
  const text = draft.trim();
  const canSend = text.length > 0 && !pending && !needsPhoto;

  const send = () => {
    if (!canSend) return;
    const key = `${attached?.postId ?? ''}:${text}`;
    if (sendRef.current?.key !== key) sendRef.current = { id: createUuid(), key };
    const id = sendRef.current.id;
    const post: DmPost | undefined = attached
      ? { groupId: attached.groupId, id: attached.postId, objectPath: attached.objectPath, removed: false }
      : undefined;
    setPending({ body: text, createdAt: new Date().toISOString(), fromMe: true, id, pending: true, ...(post ? { post } : {}) });
    setMessage(undefined);
    api.sendDm(partner.id, text, attached?.postId, id).then(
      async () => {
        sendRef.current = undefined;
        if (!mountedRef.current) return;
        setDraft('');
        setAttached(undefined);
        try {
          await live.reload();
        } catch {
          // The list catches up on its own.
        }
        if (mountedRef.current) setPending(undefined);
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setPending(undefined);
        setMessage(errorMessage(errorCodeOf(error), 'message'));
      },
    );
  };

  const header = (
    <ScreenBar onBack={onBack} testID="group-dm-back">
      <Avatar
        name={partner.name}
        seed={partner.id}
        size={32}
        uri={partner.avatarPath ? urls[partner.avatarPath] : undefined}
      />
      <Text accessibilityRole="header" numberOfLines={1} style={styles.chatTitle}>
        {partner.name}
      </Text>
    </ScreenBar>
  );

  if (live.status === 'loading') {
    return (
      <View style={demoStyles.screen} testID="group-dm">
        {header}
        <LoadingView label="メッセージを読みこんでいます" testID="group-dm-loading" />
      </View>
    );
  }
  if (!live.data) {
    return (
      <View style={demoStyles.screen} testID="group-dm">
        {header}
        <ErrorView message={errorMessage(live.errorCode, 'load')} onRetry={live.refresh} testID="group-dm-error" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={demoStyles.screen}
      testID="group-dm"
    >
      <StatusBar style="dark" />
      {header}
      <ScrollView
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        ref={scrollRef}
        style={demoStyles.screen}
        testID="group-dm-messages"
      >
        <Text style={styles.chatNote}>
          {partner.name}さんとあなただけの会話です。グループのほかの人には見えません。
        </Text>
        {shown.map((item) => (
          <Bubble key={item.id} message={item} urls={urls} />
        ))}
      </ScrollView>
      <View style={styles.composer}>
        {message ? (
          <DemoNotice role="alert" testID="group-dm-error-message">
            {message}
          </DemoNotice>
        ) : null}
        {attached ? (
          <View style={styles.attached} testID="group-dm-attached">
            <PostPhoto
              post={{ groupId: attached.groupId, id: attached.postId, objectPath: attached.objectPath, removed: false }}
              size="small"
              urls={urls}
            />
            <Text style={styles.attachedText}>この写真に返信</Text>
            {loaded.length > 0 ? (
              <Pressable
                accessibilityLabel="写真を外す"
                accessibilityRole="button"
                onPress={() => setAttached(undefined)}
                style={styles.attachedClose}
                testID="group-dm-attached-remove"
              >
                <Icon color={ui.color.inkMuted} name="close" size={18} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {needsPhoto ? (
          <Text style={styles.chatNote}>会話は、フィードの写真の「返信」から始められます。</Text>
        ) : (
          <View style={styles.inputRow}>
            <TextInput
              accessibilityLabel={`${partner.name}さんへのメッセージ`}
              maxLength={dmMaxLength}
              multiline
              // One line to start; it grows up to maxHeight as the text does.
              numberOfLines={1}
              onChangeText={setDraft}
              placeholder="メッセージを送る"
              placeholderTextColor={ui.color.inkSoft}
              style={styles.input}
              testID="group-dm-input"
              value={draft}
            />
            <Pressable
              accessibilityLabel="送る"
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSend }}
              disabled={!canSend}
              onPress={send}
              style={({ pressed }) => [
                styles.sendButton,
                canSend ? null : styles.sendDisabled,
                pressed ? styles.pressed : null,
              ]}
              testID="group-dm-send"
            >
              <Icon color={ui.color.onInk} name="send" size={20} strokeWidth={2.4} />
            </Pressable>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  attached: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  attachedClose: { alignItems: 'center', height: 44, justifyContent: 'center', marginLeft: 'auto', width: 44 },
  attachedText: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  back: {
    alignItems: 'center',
    borderRadius: ui.radius.button,
    height: 44,
    justifyContent: 'center',
    marginLeft: -10,
    width: 44,
  },
  bar: {
    alignItems: 'center',
    alignSelf: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    maxWidth: 520,
    paddingBottom: space.xs,
    paddingHorizontal: 20,
    paddingTop: space.sm,
    width: '100%',
  },
  barTitle: { ...ui.type.title, color: ui.color.ink, flex: 1 },
  bubble: { borderRadius: 18, maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 9 },
  bubbleMine: { backgroundColor: ui.color.ink },
  bubbleRow: { alignItems: 'flex-start', gap: 6, marginTop: space.sm },
  bubbleRowMine: { alignItems: 'flex-end' },
  bubbleText: { ...ui.type.body, color: ui.color.ink },
  bubbleTextMine: { ...ui.type.body, color: ui.color.onInk },
  bubbleTheirs: { backgroundColor: ui.color.surfaceSunken },
  chatContent: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.md,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    width: '100%',
  },
  chatNote: { ...ui.type.caption, color: ui.color.inkMuted, textAlign: 'center' },
  chatTitle: { ...ui.type.headline, color: ui.color.ink, flex: 1 },
  composer: {
    alignSelf: 'center',
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    gap: space.sm,
    maxWidth: 520,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    width: '100%',
  },
  content: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: 20,
    paddingTop: space.xs,
    width: '100%',
  },
  dot: { backgroundColor: ui.color.accent, borderRadius: 5, height: 10, width: 10 },
  dotColumn: { alignItems: 'center', width: 14 },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  emptyText: { ...ui.type.body, color: ui.color.inkMuted, textAlign: 'center' },
  failed: { marginVertical: space.sm },
  fill: { height: '100%', width: '100%' },
  input: {
    ...ui.type.body,
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: 22,
    color: ui.color.ink,
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  inputRow: { alignItems: 'flex-end', flexDirection: 'row', gap: space.sm },
  loading: { gap: space.sm, marginTop: space.sm },
  loadingRow: { borderRadius: ui.radius.tile, height: 64, width: '100%' },
  pending: { opacity: 0.55 },
  postPhotoLarge: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
    overflow: 'hidden',
    width: 150,
  },
  postPhotoSmall: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: 6,
    overflow: 'hidden',
    width: 36,
  },
  postRemoved: { alignItems: 'center', justifyContent: 'center', padding: 6 },
  postRemovedText: { ...ui.type.caption, color: ui.color.inkMuted, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  replyLabel: { ...ui.type.caption, color: ui.color.inkMuted },
  replyTo: { alignItems: 'flex-start', gap: 4 },
  replyToMine: { alignItems: 'flex-end' },
  sendButton: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  sendDisabled: { opacity: 0.3 },
  threadLast: { ...ui.type.callout, color: ui.color.inkMuted },
  threadLastNew: { ...ui.type.callout, color: ui.color.ink, fontWeight: '700' },
  threadName: { ...ui.type.body, color: ui.color.ink },
  threadNameNew: { ...ui.type.bodyStrong, color: ui.color.ink },
  threadPhoto: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: 6,
    overflow: 'hidden',
    width: 40,
  },
  threadRow: {
    alignItems: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.sm + 2,
    minHeight: 72,
    paddingVertical: space.sm,
  },
  threadText: { flex: 1, minWidth: 0 },
  threadWhen: { ...ui.type.caption, color: ui.color.inkSoft, marginTop: 1 },
});
