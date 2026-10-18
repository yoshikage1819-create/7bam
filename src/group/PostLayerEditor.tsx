// Drawing on a post at the time of a reaction. The photo is not changed: the
// caller's doodles and Stickers are their own layer, stacked over everyone
// else's. Only the caller's layer can be changed here, and it is saved when
// they press 保存する.

import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { DemoPageCanvas } from '../demo/DemoPageCanvas';
import {
  DemoButton,
  DemoIconButton,
  DemoNotice,
  demoColor,
  demoStyles,
  fittedCanvasWidth,
} from '../demo/demoUi';
import {
  createLocalDoodleHistoryState,
  reduceLocalDoodleHistory,
  type LocalDoodleHistoryAction,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import { createEmptyPageDecorationSnapshot, type PageDecorationSnapshot } from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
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
  const canvasWidth = fittedCanvasWidth({ height: windowHeight, width: windowWidth }, true);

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

  return (
    <View style={styles.root} testID="group-layer">
      <ScrollView
        contentContainerStyle={demoStyles.content}
        scrollEnabled={!drawing}
        style={demoStyles.screen}
      >
        <View style={styles.header}>
          <DemoIconButton icon="back" label="もどる" onPress={back} testID="group-layer-back" />
          <Text numberOfLines={1} style={styles.title}>
            {loaded.authorName}さんの写真に落書き
          </Text>
        </View>
        {photoUrl ? (
          <View style={[styles.canvasFit, { width: canvasWidth }]}>
            <FadeInView distance={6}>
              <DemoPageCanvas
                accessibilityLabel={`${loaded.authorName}さんの写真。ほかの人の落書き${
                  loaded.others.length > 0 ? 'あり' : 'なし'
                }。自分の線${strokeCount}本、Sticker${snapshot.bundledStickerPlacements.length}個。${
                  drawing ? 'ペンで描けます。' : 'Stickerをタップで選べます。'
                }`}
                drawing={drawing}
                drawingInk={tools.ink}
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
        <Text style={[demoStyles.context, styles.note]}>
          写真はそのままで、落書きは上に重なります。直せるのは自分の落書きだけです。
        </Text>
        {message ? (
          <DemoNotice role="alert" testID="group-layer-message">
            {message}
          </DemoNotice>
        ) : null}
        {leaving ? (
          <DemoNotice role="alert" testID="group-layer-unsaved">
            保存していない落書きがあります。
          </DemoNotice>
        ) : null}
        <View style={styles.actions}>
          <View style={styles.action}>
            <DemoButton
              disabled={saving || !unsaved}
              icon="check"
              label={saving ? '保存しています' : '保存する'}
              onPress={save}
              testID="group-layer-save"
              variant="primary"
            />
          </View>
          {leaving ? (
            <View style={styles.action}>
              <DemoButton
                disabled={saving}
                label="保存しないでもどる"
                onPress={() => onBack(false)}
                testID="group-layer-discard"
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
      <DecorationDock drawing={drawing} history={history} strokeCount={strokeCount} tools={tools} />
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  canvasFit: { alignSelf: 'center' },
  centered: { gap: space.md, justifyContent: 'center', padding: space.lg },
  header: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  note: { color: demoColor.textSecondary, marginTop: space.sm },
  root: { backgroundColor: ui.color.canvas, flex: 1 },
  title: { ...ui.type.title, color: demoColor.textPrimary, flex: 1 },
});
