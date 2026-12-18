// Drawing on a post at the time of a reaction, with the photo as large as the
// screen allows on black. The photo is not changed: the caller's doodles and
// Stickers are their own layer, stacked over everyone else's. Only the
// caller's layer can be changed here, and it is saved when they press 完了.

import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { DemoPageCanvas } from '../demo/DemoPageCanvas';
import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import {
  createLocalDoodleHistoryState,
  reduceLocalDoodleHistory,
  type LocalDoodleHistoryAction,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import { createEmptyPageDecorationSnapshot, type PageDecorationSnapshot } from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { FadeInView, ui } from '../ui/kit';
import type { GroupPost } from './groupApiMapping';
import { errorMessage } from './groupLogic';
import { layersUnder } from './postLayers';
import type { GroupScreenContext } from './GroupScreens';
import { DecorationDock, useDecorationTools } from './DecorationDock';
import { ErrorView, LoadingView, PhotoPlaceholder, errorCodeOf } from './groupUi';

const { space } = prototypeTokens;

type Loaded = {
  authorName: string;
  // The caller's own layer as stored, and its revision (0: none yet).
  own: PageDecorationSnapshot;
  others: PageDecorationSnapshot[];
  post: GroupPost;
  revision: number;
};

export function PostLayerEditor({
  context,
  onBack,
  postId,
}: {
  context: GroupScreenContext;
  // saved: the caller's layer changed, so the feed should be read again.
  onBack: (saved: boolean) => void;
  postId: string;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const [loaded, setLoaded] = useState<Loaded | undefined>();
  const [failed, setFailed] = useState<string | undefined>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.listPosts(groupId), api.listPostLayers(groupId), api.listMembers(groupId)]).then(
      ([posts, layers, members]) => {
        if (cancelled) return;
        const post = posts.find((candidate) => candidate.id === postId);
        if (!post) {
          setFailed(errorMessage('NOT_FOUND', 'load'));
          return;
        }
        ensureUrls([post.objectPath]);
        const own = layers.find((layer) => layer.postId === postId && layer.memberId === memberId);
        setLoaded({
          authorName:
            members.find((member) => member.memberId === post.authorId)?.displayName ?? 'メンバー',
          others: layersUnder(layers, postId, memberId),
          own: own?.decoration ?? (createEmptyPageDecorationSnapshot() as PageDecorationSnapshot),
          post,
          revision: own?.revision ?? 0,
        });
      },
      (error: unknown) => {
        if (!cancelled) setFailed(errorMessage(errorCodeOf(error), 'load'));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, attempt, ensureUrls, groupId, memberId, postId]);

  if (failed) {
    return (
      <View style={[demoStyles.screen, styles.centered]} testID="group-layer">
        <ErrorView
          message={failed}
          onRetry={() => {
            setFailed(undefined);
            setAttempt((value) => value + 1);
          }}
          testID="group-layer-error"
        />
        <DemoButton label="もどる" onPress={() => onBack(false)} testID="group-layer-back" variant="quiet" />
      </View>
    );
  }
  if (!loaded) return <LoadingView label="写真を開いています" testID="group-layer-loading" />;
  return (
    <LayerSession
      loaded={loaded}
      onBack={onBack}
      photoUrl={urls[loaded.post.objectPath]}
      context={context}
    />
  );
}

function LayerSession({
  context,
  loaded,
  onBack,
  photoUrl,
}: {
  context: GroupScreenContext;
  loaded: Loaded;
  onBack: (saved: boolean) => void;
  photoUrl: string | undefined;
}) {
  const { api } = context;
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [history, setHistory] = useState<LocalDoodleHistoryState>(() =>
    createLocalDoodleHistoryState({ snapshot: loaded.own }),
  );
  const historyRef = useRef(history);
  const [confirmed, setConfirmed] = useState(loaded.own);
  const [revision, setRevision] = useState(loaded.revision);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const [leaving, setLeaving] = useState(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const commit = (next: LocalDoodleHistoryState) => {
    historyRef.current = next;
    setHistory(next);
  };
  const applyActions = (actions: readonly LocalDoodleHistoryAction[]) => {
    if (saving) return;
    const current = historyRef.current;
    const next = actions.reduce(reduceLocalDoodleHistory, current);
    if (next === current) return;
    commit(next);
    setLeaving(false);
    setMessage(undefined);
  };
  const applyIdle = (action: LocalDoodleHistoryAction) => {
    applyActions(
      historyRef.current.state === 'drawing'
        ? [{ type: 'finish-drawing' }, action, { type: 'start-drawing' }]
        : [action],
    );
  };

  const snapshot = history.present;
  const tools = useDecorationTools({
    applyActions,
    applyIdle,
    defaultInk: 'white',
    getPresent: () => historyRef.current.present,
    snapshot,
  });
  const drawing = history.state === 'drawing';
  const unsaved = snapshot !== confirmed;
  const strokeCount = snapshot.doodleLayer.strokes.length;
  // The stage is measured after the first layout; until then, a guess.
  const [stage, setStage] = useState<{ height: number; width: number } | undefined>();
  const room = stage ?? { height: windowHeight - 260, width: windowWidth };
  const canvasWidth = Math.max(200, Math.min(room.width, room.height * 0.75));

  const save = () => {
    if (saving || !unsaved) return;
    const sending = snapshot;
    setSaving(true);
    setMessage(undefined);
    api.savePostLayer(loaded.post.id, revision, sending).then(
      (result) => {
        if (!mountedRef.current) return;
        setSaving(false);
        if (result.saved) {
          setConfirmed(sending);
          setRevision(result.revision);
          onBack(true);
          return;
        }
        // Changed from another screen meanwhile: start again from that.
        const newer =
          result.decoration ?? (createEmptyPageDecorationSnapshot() as PageDecorationSnapshot);
        commit(createLocalDoodleHistoryState({ snapshot: newer }));
        setConfirmed(newer);
        setRevision(result.revision);
        tools.setSelectedPlacementId(undefined);
        setMessage('ほかの画面で、あなたの落書きが変わっていました。いまの落書きを読みこみました。');
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setSaving(false);
        setMessage(errorMessage(errorCodeOf(error), 'layer'));
      },
    );
  };

  const back = () => {
    if (saving) return;
    if (unsaved && !leaving) {
      setLeaving(true);
      return;
    }
    onBack(false);
  };

  // Done saves what changed and goes back; with nothing changed it only goes back.
  const done = () => {
    if (saving) return;
    if (unsaved) save();
    else onBack(false);
  };

  return (
    <View style={styles.root} testID="group-layer">
      <StatusBar style="light" />
      <View style={styles.topBar}>
        <Pressable
          accessibilityLabel="もどる"
          accessibilityRole="button"
          disabled={saving}
          onPress={back}
          style={({ pressed }) => [styles.close, pressed ? styles.pressed : null]}
          testID="group-layer-back"
        >
          <Icon color={ui.color.onInk} name="close" size={22} />
        </Pressable>
        <Text numberOfLines={1} style={styles.title}>
          {loaded.authorName}さんの写真
        </Text>
        <Pressable
          accessibilityLabel={unsaved ? '落書きを保存してもどる' : 'もどる'}
          accessibilityRole="button"
          accessibilityState={{ busy: saving, disabled: saving }}
          disabled={saving}
          onPress={done}
          style={({ pressed }) => [styles.done, pressed ? styles.pressed : null]}
          testID="group-layer-save"
        >
          <Text style={styles.doneText}>{saving ? '保存中' : '完了'}</Text>
        </Pressable>
      </View>
      {/* The photo as large as the room between the bar and the tools allows. */}
      <View
        onLayout={(event) => {
          const { height, width } = event.nativeEvent.layout;
          if (height > 0 && width > 0) setStage({ height, width });
        }}
        style={styles.stage}
      >
        {photoUrl ? (
          <View style={{ width: canvasWidth }}>
            <FadeInView distance={6}>
              <DemoPageCanvas
                accessibilityLabel={`${loaded.authorName}さんの写真。写真はそのままで、落書きは上に重なります。ほかの人の落書き${
                  loaded.others.length > 0 ? 'あり' : 'なし'
                }。自分の線${strokeCount}本、Sticker${snapshot.bundledStickerPlacements.length}個。${
                  drawing ? 'ペンで描けます。' : 'Stickerをタップで選べます。'
                }`}
                drawing={drawing}
                drawingPen={tools.drawingPen}
                erasing={tools.erasing}
                onEraseStrokes={tools.eraseStrokes}
                onChangePlacement={(placementId, transform) =>
                  applyIdle({ ...transform, placementId, type: 'set-bundled-sticker-transform' })
                }
                onCompleteStroke={tools.completeStroke}
                onSelectPlacement={tools.setSelectedPlacementId}
                photoUri={photoUrl}
                selectedPlacementId={tools.selectedPlacementId}
                snapshot={snapshot}
                testID="group-editor-canvas"
                underlays={loaded.others}
              />
            </FadeInView>
          </View>
        ) : (
          <PhotoPlaceholder />
        )}
        {message || leaving ? (
          <View style={styles.notice}>
            {message ? (
              <DemoNotice role="alert" testID="group-layer-message">
                {message}
              </DemoNotice>
            ) : null}
            {leaving ? (
              <View style={styles.leaveCard} testID="group-layer-unsaved">
                <Text accessibilityLiveRegion="polite" style={styles.leaveText}>
                  保存していない落書きがあります。
                </Text>
                <View style={styles.leaveActions}>
                  <View style={styles.leaveAction}>
                    <DemoButton
                      disabled={saving}
                      label="保存しないでもどる"
                      onPress={() => onBack(false)}
                      testID="group-layer-discard"
                    />
                  </View>
                  <View style={styles.leaveAction}>
                    <DemoButton
                      disabled={saving}
                      label="保存する"
                      onPress={save}
                      testID="group-layer-leave-save"
                      variant="primary"
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      <DecorationDock
        drawing={drawing}
        history={history}
        sheet
        strokeCount={strokeCount}
        tools={tools}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { gap: space.md, justifyContent: 'center', padding: space.lg },
  close: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  done: {
    alignItems: 'center',
    backgroundColor: ui.color.canvas,
    borderRadius: 22,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: space.md,
  },
  doneText: { ...ui.type.bodyStrong, color: ui.color.ink },
  leaveAction: { flexGrow: 1, flexShrink: 1, minWidth: 140 },
  leaveActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  leaveCard: {
    backgroundColor: ui.color.canvas,
    borderRadius: ui.radius.card,
    padding: space.md,
  },
  leaveText: { ...ui.type.bodyStrong, color: ui.color.ink },
  // Messages float over the top of the photo, so the photo keeps its size.
  notice: { gap: space.sm, left: space.md, position: 'absolute', right: space.md, top: space.sm },
  pressed: { opacity: 0.6 },
  // The photo on black, as in a camera's own editor.
  root: { backgroundColor: '#000000', flex: 1 },
  stage: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  title: { ...ui.type.bodyStrong, color: ui.color.onInk, flex: 1, textAlign: 'center' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
});
