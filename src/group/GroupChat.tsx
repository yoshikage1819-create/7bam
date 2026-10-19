// One chat per Group, like the talk of a setlog room: anyone in the Group
// writes there, and a message can be about one of the Group's photos, which
// it then carries. Text and emoji only; nothing disappears; no one is told
// who has read what, and nothing is counted.
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import type { ChatMessage, ChatPost, GroupChat } from './groupApiMapping';
import { errorMessage } from './groupLogic';
import { formatRelativeTime } from './groupNotificationLogic.ts';
import type { GroupScreenContext } from './GroupScreens';
import { createUuid, errorCodeOf, ErrorView, LoadingView, useLiveData } from './groupUi';

const { space } = prototypeTokens;

const chatsIntervalMs = 30_000;
const messagesIntervalMs = 5_000;
export const chatMaxLength = 500;

// The Group whose chat is open.
export type ChatGroup = { iconPath?: string; id: string; name: string };
// The photo a new message is about.
export type ChatReplyTarget = {
  authorId: string;
  authorName: string;
  objectPath: string;
  postId: string;
};

// 「ゆいさんの写真」, or 「あなたの写真」 for the viewer's own.
function photoOf(authorId: string, authorName: string | undefined, memberId: string) {
  if (authorId === memberId) return 'あなたの写真';
  return authorName ? `${authorName}さんの写真` : '写真';
}

export type GroupChatsState = {
  chats: readonly GroupChat[] | undefined;
  failed: boolean;
  reload: () => void;
  unread: boolean;
};

// Loads on mount, every 30 seconds while the page is visible, when the page
// comes back to the front, and on demand. A failed reload keeps the last list.
export function useGroupChats(api: GroupApi): GroupChatsState {
  const [loaded, setLoaded] = useState<{ chats?: readonly GroupChat[]; failed: boolean }>({
    failed: false,
  });
  const mountedRef = useRef(true);
  const requestRef = useRef(0);

  const load = useCallback(() => {
    requestRef.current += 1;
    const request = requestRef.current;
    api.listGroupChats().then(
      (chats) => {
        if (mountedRef.current && request === requestRef.current) setLoaded({ chats, failed: false });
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
    }, chatsIntervalMs);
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

  const unread = loaded.chats?.some((chat) => chat.unread) ?? false;
  return useMemo(
    () => ({ chats: loaded.chats, failed: loaded.failed, reload: load, unread }),
    [load, loaded.chats, loaded.failed, unread],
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

function ScreenBar({ children, onBack, testID }: { children: ReactNode; onBack: () => void; testID: string }) {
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
// The chats of the viewer's Groups
// ---------------------------------------------------------------------------

function lastLine(chat: GroupChat) {
  if (!chat.lastBody) return 'まだ書きこみはありません';
  const who = chat.lastFromMe ? 'あなた' : (chat.lastSenderName ?? 'メンバー');
  return `${who}：${chat.lastHasPost ? '📷 ' : ''}${chat.lastBody}`;
}

export function ChatsScreen({
  chats: state,
  context,
  onBack,
  onOpen,
}: {
  chats: GroupChatsState;
  context: GroupScreenContext;
  onBack: () => void;
  onOpen: (group: ChatGroup) => void;
}) {
  const { ensureUrls, urls } = context;
  const nowMs = useNowMs();
  const { chats, failed, reload } = state;
  const iconKey = (chats ?? []).flatMap((chat) => (chat.iconPath ? [chat.iconPath] : [])).join(',');
  useEffect(() => {
    if (iconKey) ensureUrls(iconKey.split(','));
  }, [ensureUrls, iconKey]);
  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <View style={demoStyles.screen} testID="group-chats">
      <StatusBar style="dark" />
      <ScreenBar onBack={onBack} testID="group-chats-back">
        <Text accessibilityRole="header" style={styles.barTitle}>
          チャット
        </Text>
      </ScreenBar>
      <ScrollView contentContainerStyle={styles.content} style={demoStyles.screen}>
        {failed ? (
          <View style={styles.failed} testID="group-chats-failed">
            <DemoNotice role="alert">チャットを読みこめませんでした。</DemoNotice>
            <View style={demoStyles.row}>
              <DemoButton icon="refresh" label="もう一度読みこむ" onPress={reload} testID="group-chats-retry" />
            </View>
          </View>
        ) : null}
        {chats === undefined ? (
          failed ? null : (
            <View
              accessibilityLabel="チャットを読みこんでいます"
              accessibilityRole="progressbar"
              accessible
              style={styles.loading}
            >
              {Array.from({ length: 2 }, (_, index) => (
                <Skeleton key={index} style={styles.loadingRow} />
              ))}
            </View>
          )
        ) : (
          <View testID="group-chats-list">
            {chats.map((chat) => {
              const when = chat.lastAt ? formatRelativeTime(chat.lastAt, nowMs) : '';
              const line = lastLine(chat);
              return (
                <PressableScale
                  accessibilityHint="グループのチャットをひらきます。"
                  accessibilityLabel={`${chat.unread ? '新着 ' : ''}${chat.groupName}。${line}${when ? `。${when}` : ''}`}
                  accessibilityRole="button"
                  key={chat.groupId}
                  onPress={() =>
                    onOpen({
                      id: chat.groupId,
                      name: chat.groupName,
                      ...(chat.iconPath ? { iconPath: chat.iconPath } : {}),
                    })
                  }
                  pressedScale={0.99}
                  style={styles.chatRow}
                  testID="group-chat-row"
                >
                  <Avatar
                    name={chat.groupName}
                    seed={chat.groupId}
                    size={48}
                    uri={chat.iconPath ? urls[chat.iconPath] : undefined}
                  />
                  <View style={styles.chatRowText}>
                    <Text numberOfLines={1} style={chat.unread ? styles.rowNameNew : styles.rowName}>
                      {chat.groupName}
                    </Text>
                    <Text numberOfLines={1} style={chat.unread ? styles.rowLastNew : styles.rowLast}>
                      {line}
                    </Text>
                    {when ? <Text style={styles.rowWhen}>{when}</Text> : null}
                  </View>
                  {/* The dot and the heavier text both say "new": never colour alone. */}
                  <View accessible={false} style={styles.dotColumn}>
                    {chat.unread ? <View style={styles.dot} testID="group-chat-row-new" /> : null}
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// One Group's chat
// ---------------------------------------------------------------------------

function PostCard({
  memberId,
  mine,
  post,
  urls,
}: {
  memberId: string;
  mine: boolean;
  post: ChatPost;
  urls: GroupScreenContext['urls'];
}) {
  const uri = post.objectPath ? urls[post.objectPath] : undefined;
  const whose = photoOf(post.authorId, post.authorName, memberId);
  return (
    <View style={[styles.postCard, mine ? styles.alignEnd : null]}>
      <Text style={styles.postLabel}>{whose}について</Text>
      {post.removed || !post.objectPath ? (
        <View style={[styles.postPhoto, styles.postRemoved]} testID="group-chat-post-removed">
          <Text style={styles.postRemovedText}>取り下げられた写真</Text>
        </View>
      ) : (
        <View accessibilityLabel={whose} accessibilityRole="image" accessible style={styles.postPhoto}>
          {uri ? <FadeImage style={styles.fill} uri={uri} /> : <Skeleton style={styles.fill} />}
        </View>
      )}
    </View>
  );
}

// A message on screen; a pending one was sent from here and waits for the server.
type ShownMessage = ChatMessage & { pending?: boolean };

function MessageRow({
  memberId,
  message,
  showSender,
  urls,
}: {
  memberId: string;
  message: ShownMessage;
  // The first of a run by the same person shows who wrote it.
  showSender: boolean;
  urls: GroupScreenContext['urls'];
}) {
  const mine = message.fromMe;
  const name = message.senderName ?? 'メンバー';
  return (
    <View
      style={[styles.messageRow, mine ? styles.messageRowMine : null, showSender ? styles.messageRowFirst : null]}
      testID={mine ? 'group-chat-mine' : 'group-chat-theirs'}
    >
      {mine ? null : (
        <View style={styles.senderColumn}>
          {showSender ? (
            <Avatar
              name={name}
              seed={message.senderId}
              size={32}
              uri={message.senderAvatarPath ? urls[message.senderAvatarPath] : undefined}
            />
          ) : null}
        </View>
      )}
      <View style={[styles.messageBody, mine ? styles.alignEnd : null]}>
        {showSender && !mine ? <Text style={styles.senderName}>{name}</Text> : null}
        {message.post ? <PostCard memberId={memberId} mine={mine} post={message.post} urls={urls} /> : null}
        <View
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleTheirs,
            message.pending ? styles.pending : null,
          ]}
        >
          <Text selectable style={mine ? styles.bubbleTextMine : styles.bubbleText}>
            {message.body}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function ChatScreen({
  context,
  group,
  onBack,
  onRead,
  replyTo,
}: {
  context: GroupScreenContext;
  group: ChatGroup;
  onBack: () => void;
  // Called after the chat was marked read, so dots can update.
  onRead: () => void;
  // The photo this visit started from; it goes with the next message.
  replyTo?: ChatReplyTarget;
}) {
  const { api, ensureUrls, urls } = context;
  const live = useLiveData(async () => {
    const messages = await api.listGroupMessages(group.id);
    ensureUrls([
      ...messages.flatMap((message) => [
        ...(message.post?.objectPath ? [message.post.objectPath] : []),
        ...(message.senderAvatarPath ? [message.senderAvatarPath] : []),
      ]),
      ...(group.iconPath ? [group.iconPath] : []),
    ]);
    return messages;
  }, messagesIntervalMs);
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

  // Whatever others wrote is read once it is on screen.
  const newestFromOthers =
    live.data?.filter((message) => !message.fromMe).map((message) => message.id).pop() ?? '';
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  });
  useEffect(() => {
    if (!live.data) return;
    api.markGroupChatRead(group.id).then(
      () => onReadRef.current(),
      () => undefined,
    );
    // Once on opening, then whenever something new from others arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, group.id, newestFromOthers, live.data === undefined]);

  const [draft, setDraft] = useState('');
  const [attached, setAttached] = useState<ChatReplyTarget | undefined>(replyTo);
  const [pending, setPending] = useState<ShownMessage | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  // One id per text, so pressing again after a lost reply cannot send it twice.
  const sendRef = useRef<{ id: string; key: string } | undefined>(undefined);
  const scrollRef = useRef<ScrollView>(null);

  const loaded = live.data ?? [];
  const shown: ShownMessage[] =
    pending && !loaded.some((item) => item.id === pending.id) ? [...loaded, pending] : loaded;
  const text = draft.trim();
  const canSend = text.length > 0 && !pending;

  const send = () => {
    if (!canSend) return;
    const key = `${attached?.postId ?? ''}:${text}`;
    if (sendRef.current?.key !== key) sendRef.current = { id: createUuid(), key };
    const id = sendRef.current.id;
    setPending({
      body: text,
      createdAt: new Date().toISOString(),
      fromMe: true,
      groupId: group.id,
      id,
      pending: true,
      senderId: context.memberId,
      ...(attached
        ? {
            post: {
              authorId: attached.authorId,
              authorName: attached.authorName,
              id: attached.postId,
              objectPath: attached.objectPath,
              removed: false,
            },
          }
        : {}),
    });
    setMessage(undefined);
    api.sendGroupMessage(group.id, text, attached?.postId, id).then(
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
    <ScreenBar onBack={onBack} testID="group-chat-back">
      <Avatar
        name={group.name}
        seed={group.id}
        size={32}
        uri={group.iconPath ? urls[group.iconPath] : undefined}
      />
      <Text accessibilityRole="header" numberOfLines={1} style={styles.chatTitle}>
        {group.name}
      </Text>
    </ScreenBar>
  );

  if (live.status === 'loading') {
    return (
      <View style={demoStyles.screen} testID="group-chat">
        {header}
        <LoadingView label="チャットを読みこんでいます" testID="group-chat-loading" />
      </View>
    );
  }
  if (!live.data) {
    return (
      <View style={demoStyles.screen} testID="group-chat">
        {header}
        <ErrorView message={errorMessage(live.errorCode, 'load')} onRetry={live.refresh} testID="group-chat-error" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={demoStyles.screen}
      testID="group-chat"
    >
      <StatusBar style="dark" />
      {header}
      <ScrollView
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        ref={scrollRef}
        style={demoStyles.screen}
        testID="group-chat-messages"
      >
        <Text style={styles.chatNote}>
          {group.name}のメンバーだけが見られるチャットです。フィードの写真の「返信」から、その写真について話せます。
        </Text>
        {shown.length === 0 ? (
          <FadeInView style={styles.empty} testID="group-chat-empty">
            <Icon color={ui.color.inkSoft} name="chat" size={32} />
            <Text style={styles.emptyText}>まだ書きこみはありません。</Text>
          </FadeInView>
        ) : null}
        {shown.map((item, index) => (
          <MessageRow
            key={item.id}
            memberId={context.memberId}
            message={item}
            showSender={index === 0 || shown[index - 1]?.senderId !== item.senderId}
            urls={urls}
          />
        ))}
      </ScrollView>
      <View style={styles.composer}>
        {message ? (
          <DemoNotice role="alert" testID="group-chat-error-message">
            {message}
          </DemoNotice>
        ) : null}
        {attached ? (
          <View style={styles.attached} testID="group-chat-attached">
            <View style={styles.attachedPhoto}>
              {urls[attached.objectPath] ? (
                <FadeImage style={styles.fill} uri={urls[attached.objectPath]} />
              ) : (
                <Skeleton style={styles.fill} />
              )}
            </View>
            <Text numberOfLines={1} style={styles.attachedText}>
              {photoOf(attached.authorId, attached.authorName, context.memberId)}について
            </Text>
            <Pressable
              accessibilityLabel="写真を外す"
              accessibilityRole="button"
              onPress={() => setAttached(undefined)}
              style={styles.attachedClose}
              testID="group-chat-attached-remove"
            >
              <Icon color={ui.color.inkMuted} name="close" size={18} />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.inputRow}>
          <TextInput
            accessibilityLabel={`${group.name}のチャットに書きこむ`}
            maxLength={chatMaxLength}
            multiline
            // One line to start; it grows up to maxHeight as the text does.
            numberOfLines={1}
            onChangeText={setDraft}
            placeholder={attached ? 'この写真について書く' : 'メッセージを書く'}
            placeholderTextColor={ui.color.inkSoft}
            style={styles.input}
            testID="group-chat-input"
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
            testID="group-chat-send"
          >
            <Icon color={ui.color.onInk} name="send" size={20} strokeWidth={2.4} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  alignEnd: { alignItems: 'flex-end' },
  attached: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  attachedClose: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  attachedPhoto: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: 6,
    overflow: 'hidden',
    width: 36,
  },
  attachedText: { ...ui.type.captionStrong, color: ui.color.inkMuted, flex: 1 },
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
  bubble: { borderRadius: 18, maxWidth: '85%', paddingHorizontal: 14, paddingVertical: 9 },
  bubbleMine: { backgroundColor: ui.color.ink },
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
  chatNote: { ...ui.type.caption, color: ui.color.inkMuted, marginBottom: space.xs, textAlign: 'center' },
  chatRow: {
    alignItems: 'center',
    borderBottomColor: ui.color.hairline,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: space.sm + 2,
    minHeight: 72,
    paddingVertical: space.sm,
  },
  chatRowText: { flex: 1, minWidth: 0 },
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
  messageBody: { alignItems: 'flex-start', flex: 1, gap: 4, minWidth: 0 },
  messageRow: { flexDirection: 'row', gap: space.xs, marginTop: 4 },
  messageRowFirst: { marginTop: space.md },
  messageRowMine: { justifyContent: 'flex-end' },
  pending: { opacity: 0.55 },
  postCard: { alignItems: 'flex-start', gap: 4 },
  postLabel: { ...ui.type.caption, color: ui.color.inkMuted },
  postPhoto: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
    overflow: 'hidden',
    width: 150,
  },
  postRemoved: { alignItems: 'center', justifyContent: 'center', padding: 6 },
  postRemovedText: { ...ui.type.caption, color: ui.color.inkMuted, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  rowLast: { ...ui.type.callout, color: ui.color.inkMuted },
  rowLastNew: { ...ui.type.callout, color: ui.color.ink, fontWeight: '700' },
  rowName: { ...ui.type.body, color: ui.color.ink },
  rowNameNew: { ...ui.type.bodyStrong, color: ui.color.ink },
  rowWhen: { ...ui.type.caption, color: ui.color.inkSoft, marginTop: 1 },
  sendButton: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  sendDisabled: { opacity: 0.3 },
  senderColumn: { width: 32 },
  senderName: { ...ui.type.captionStrong, color: ui.color.inkMuted },
});
