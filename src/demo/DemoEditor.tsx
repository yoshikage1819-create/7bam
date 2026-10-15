import { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { stickerDisplayNames } from '../stickers/stickerGraphics';
import { Chip, FadeInView, PressableScale, ProgressSegments, ui } from '../ui/kit';

import {
  createLocalDoodleStrokeId,
  type DoodlePoint,
} from '../doodle/strokeSchema';
import {
  createLocalDoodleHistoryState,
  reduceLocalDoodleHistory,
  type LocalDoodleHistoryAction,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import {
  createLocalBundledStickerPlacementId,
  findBundledStickerDefinition,
  isInkedSticker,
  stickerTrayIds,
  provisionalStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import { DemoPageCanvas, StickerPreview } from './DemoPageCanvas';
import { demoZineTitleMaxLength, type DemoPhoto, type DemoZine } from './demoState';
import {
  DemoButton,
  DemoIconButton,
  DemoNotice,
  demoColor,
  demoStyles,
  fittedCanvasWidth,
} from './demoUi';

type DemoEditorProps = {
  onBack: () => void;
  onComplete: () => void;
  onRename: (title: string) => void;
  onSaveDecoration: (pageId: string, decoration: PageDecorationSnapshot) => void;
  photos: readonly DemoPhoto[];
  zine: DemoZine;
};

function createEditorSessionId() {
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function DemoEditor({
  onBack,
  onComplete,
  onRename,
  onSaveDecoration,
  photos,
  zine,
}: DemoEditorProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [histories, setHistories] = useState<
    Record<string, LocalDoodleHistoryState>
  >({});
  const [selectedPlacementId, setSelectedPlacementId] = useState<
    string | undefined
  >();
  const [confirmingComplete, setConfirmingComplete] = useState(false);
  const [title, setTitle] = useState(zine.title);
  // Unique per editing session so stroke and placement ids never collide
  // with ones saved by an earlier session.
  const [sessionId] = useState(createEditorSessionId);
  const sequenceRef = useRef(0);
  const scrollRef = useRef<ScrollView>(null);
  // Bring the completion question into view when it appears.
  useEffect(() => {
    if (confirmingComplete) scrollRef.current?.scrollToEnd({ animated: true });
  }, [confirmingComplete]);
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();

  const page = zine.pages[Math.min(pageIndex, zine.pages.length - 1)];
  const photo = photos.find((candidate) => candidate.id === page.photoId);
  const history =
    histories[page.id] ??
    createLocalDoodleHistoryState({ snapshot: page.decoration });
  const snapshot = history.present;
  const drawing = history.state === 'drawing';
  const selectedPlacement = snapshot.bundledStickerPlacements.find(
    (placement) => placement.placementId === selectedPlacementId,
  );

  // Every committed change is written straight to the device-local ZINE.
  useEffect(() => {
    if (snapshot !== page.decoration) onSaveDecoration(page.id, snapshot);
  }, [onSaveDecoration, page.decoration, page.id, snapshot]);

  const dispatch = (actions: readonly LocalDoodleHistoryAction[]) => {
    const pageId = page.id;
    const fallback = page.decoration;
    setHistories((current) => {
      const start =
        current[pageId] ?? createLocalDoodleHistoryState({ snapshot: fallback });
      return {
        ...current,
        [pageId]: actions.reduce(reduceLocalDoodleHistory, start),
      };
    });
  };

  // Layer operations need the idle state; keep the pen on afterwards if it was on.
  const dispatchIdle = (action: LocalDoodleHistoryAction) => {
    dispatch(
      drawing
        ? [{ type: 'finish-drawing' }, action, { type: 'start-drawing' }]
        : [action],
    );
  };

  const handleCompleteStroke = (points: readonly DoodlePoint[]) => {
    const strokeId = createLocalDoodleStrokeId(
      sessionId,
      sequenceRef.current,
    );
    if (!strokeId) return;
    sequenceRef.current += 1;
    const createdOrder = snapshot.doodleLayer.strokes.reduce(
      (highest, stroke) => Math.max(highest, stroke.createdOrder + 1),
      0,
    );
    dispatch([
      { stroke: { createdOrder, points, strokeId }, type: 'complete-stroke' },
    ]);
  };

  const handlePlaceSticker = (stickerId: string) => {
    const placementId = createLocalBundledStickerPlacementId(
      sessionId,
      sequenceRef.current,
    );
    if (!placementId) return;
    sequenceRef.current += 1;
    // Stickers are arranged with the pen off so taps select instead of drawing.
    dispatch([
      { type: 'finish-drawing' },
      {
        placement: {
          placementId,
          rotationDegrees: 0,
          scale: provisionalStickerPlacement.initialScale,
          stickerId,
          // Photos fill the Page here, so marks are white with a dark edge.
          ...(isInkedSticker(stickerId) ? { ink: 'white' as const } : {}),
          // Each new Sticker lands a little further along so none hides another.
          x: provisionalStickerPlacement.initialX + (((snapshot.bundledStickerPlacements.length + 2) % 5) - 2) * 0.07,
          y: provisionalStickerPlacement.initialY + (((snapshot.bundledStickerPlacements.length + 1) % 3) - 1) * 0.07,
          zOrder: snapshot.bundledStickerPlacements.length,
        },
        type: 'place-bundled-sticker',
      },
    ]);
    setSelectedPlacementId(placementId);
  };

  const changePage = (nextIndex: number) => {
    dispatch([{ type: 'finish-drawing' }]);
    setSelectedPlacementId(undefined);
    setConfirmingComplete(false);
    setPageIndex(nextIndex);
  };

  const commitTitle = () => {
    if (title.trim().length > 0) onRename(title);
    else setTitle(zine.title);
  };

  const strokeCount = snapshot.doodleLayer.strokes.length;
  const pageLabel = `${pageIndex + 1} / ${zine.pages.length}`;
  const canvasWidth = fittedCanvasWidth(
    { height: windowHeight, width: windowWidth },
    true,
  );

  return (
    <View style={demoStyles.screen}>
      <ScrollView
        contentContainerStyle={demoStyles.content}
        ref={scrollRef}
        scrollEnabled={!drawing}
        style={styles.scroll}
        testID="demo-editor"
      >
        <View style={styles.header}>
          <DemoIconButton
            icon="back"
            label="ZINE一覧へもどる"
            onPress={onBack}
            testID="demo-editor-back"
          />
          <TextInput
            accessibilityLabel="ZINEのタイトル"
            maxLength={demoZineTitleMaxLength}
            onBlur={commitTitle}
            onChangeText={setTitle}
            onSubmitEditing={commitTitle}
            style={styles.titleInput}
            testID="demo-editor-title"
            value={title}
          />
          <Chip label={pageLabel} />
        </View>
        <View style={styles.segments}>
          <ProgressSegments count={zine.pages.length} current={pageIndex} />
        </View>

        {photo ? (
          <View style={[styles.canvasFit, { width: canvasWidth }]}>
            <FadeInView distance={6} key={page.id}>
              <DemoPageCanvas
                accessibilityLabel={`ページ${pageIndex + 1}。線${strokeCount}本、Sticker${snapshot.bundledStickerPlacements.length}個。${drawing ? 'ペンで描けます。' : 'Stickerをタップで選べます。'}`}
                drawing={drawing}
                onCompleteStroke={handleCompleteStroke}
                onChangePlacement={(placementId, transform) =>
                  dispatchIdle({ ...transform, placementId, type: 'set-bundled-sticker-transform' })
                }
                onSelectPlacement={setSelectedPlacementId}
                photoUri={photo.uri}
                selectedPlacementId={selectedPlacementId}
                snapshot={snapshot}
                testID="demo-editor-canvas"
              />
            </FadeInView>
          </View>
        ) : (
          <DemoNotice role="alert">このページの写真を表示できません。</DemoNotice>
        )}

        <View style={[demoStyles.row, styles.pager]}>
          <DemoButton
            disabled={pageIndex === 0}
            label="前のページ"
            onPress={() => changePage(pageIndex - 1)}
            testID="demo-editor-previous"
          />
          <Text style={styles.pageLabel}>{pageLabel}</Text>
          <DemoButton
            disabled={pageIndex >= zine.pages.length - 1}
            label="次のページ"
            onPress={() => changePage(pageIndex + 1)}
            testID="demo-editor-next"
          />
        </View>

        <View style={demoStyles.section}>
          {confirmingComplete ? (
            <View style={demoStyles.card} testID="demo-editor-complete-confirm">
              <Text style={styles.confirmTitle}>このZINEを完成させますか？</Text>
              <Text style={demoStyles.body}>
                完成させると、このZINEはもう編集できません。
              </Text>
              <View style={demoStyles.row}>
                <DemoButton
                  label="完成させる"
                  onPress={onComplete}
                  testID="demo-editor-complete-confirm-yes"
                  variant="primary"
                />
                <DemoButton
                  label="まだ編集する"
                  onPress={() => setConfirmingComplete(false)}
                  testID="demo-editor-complete-confirm-no"
                />
              </View>
            </View>
          ) : (
            <DemoButton
              label="ZINEを完成させる"
              onPress={() => {
                dispatch([{ type: 'finish-drawing' }]);
                setConfirmingComplete(true);
              }}
              testID="demo-editor-complete"
              variant="primary"
            />
          )}
          <Text style={demoStyles.body}>
            変更はこの端末に自動で保存されます。
          </Text>
        </View>
      </ScrollView>

      {/* The tools step aside while the completion question is asked. */}
      {confirmingComplete ? null : (
      <View style={demoStyles.dock}>
        <View style={demoStyles.dockInner}>
          <View style={demoStyles.dockToolbar}>
            <DemoButton
              accessibilityHint={
                drawing
                  ? 'ペンをオフにして、画面をスクロールできるようにします。'
                  : '写真の上に指やマウスで線を描けるようにします。'
              }
              label={drawing ? '描きおわる' : 'ペンで描く'}
              onPress={() =>
                dispatch([{ type: drawing ? 'finish-drawing' : 'start-drawing' }])
              }
              icon="pen"
              selected={drawing}
              testID="demo-editor-pen"
            />
            <View style={demoStyles.dockSpacer} />
            <DemoIconButton
              disabled={history.past.length === 0}
              icon="undo"
              label="もどす"
              onPress={() => dispatchIdle({ type: 'undo' })}
              testID="demo-editor-undo"
            />
            <DemoIconButton
              disabled={history.future.length === 0}
              icon="redo"
              label="やりなおす"
              onPress={() => dispatchIdle({ type: 'redo' })}
              testID="demo-editor-redo"
            />
            <DemoIconButton
              accessibilityHint="このページの線をすべて消します。「もどす」で元に戻せます。"
              disabled={strokeCount === 0}
              icon="trash"
              label="線をぜんぶ消す"
              onPress={() => dispatchIdle({ type: 'clear' })}
              testID="demo-editor-clear"
            />
          </View>

          {selectedPlacement ? (
            <View style={demoStyles.dockStickerControls} testID="demo-editor-sticker-controls">
              <DemoButton
                label="完了"
                onPress={() => setSelectedPlacementId(undefined)}
                testID="demo-editor-sticker-done"
                variant="primary"
              />
              <ScrollView
                contentContainerStyle={demoStyles.dockStickerButtonsContent}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={demoStyles.dockStickerButtons}
              >
                {(
                  [
                    ['左', 'Stickerを左へ', { direction: 'left', type: 'move-bundled-sticker' }],
                    ['上', 'Stickerを上へ', { direction: 'up', type: 'move-bundled-sticker' }],
                    ['下', 'Stickerを下へ', { direction: 'down', type: 'move-bundled-sticker' }],
                    ['右', 'Stickerを右へ', { direction: 'right', type: 'move-bundled-sticker' }],
                    ['大きく', 'Stickerを大きく', { direction: 'larger', type: 'scale-bundled-sticker' }],
                    ['小さく', 'Stickerを小さく', { direction: 'smaller', type: 'scale-bundled-sticker' }],
                    ['左回り', 'Stickerを左に回す', { direction: 'left', type: 'rotate-bundled-sticker' }],
                    ['右回り', 'Stickerを右に回す', { direction: 'right', type: 'rotate-bundled-sticker' }],
                  ] as const
                ).map(([label, spoken, action]) => (
                  <DemoButton
                    accessibilityLabel={spoken}
                    key={spoken}
                    label={label}
                    onPress={() =>
                      dispatchIdle({
                        ...action,
                        placementId: selectedPlacement.placementId,
                      } as LocalDoodleHistoryAction)
                    }
                    testID={`demo-editor-sticker-${action.type}-${action.direction}`}
                  />
                ))}
                <DemoButton
                  accessibilityHint="このStickerをページからはがします。「もどす」で元に戻せます。"
                  label="はがす"
                  onPress={() => {
                    dispatchIdle({
                      placementId: selectedPlacement.placementId,
                      type: 'remove-bundled-sticker',
                    });
                    setSelectedPlacementId(undefined);
                  }}
                  testID="demo-editor-sticker-remove"
                />
              </ScrollView>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={demoStyles.dockStickerTray}
              horizontal
              showsHorizontalScrollIndicator={false}
              testID="demo-editor-sticker-tray"
            >
              {stickerTrayIds.map((stickerId) => {
                const definition = findBundledStickerDefinition(stickerId);
                if (!definition) return null;
                return (
                  <PressableScale
                    accessibilityHint="ページのまんなかに置きます。置いたあと、指で動かせます。"
                    accessibilityLabel={`${stickerDisplayNames[definition.graphicKey]}のStickerを置く`}
                    accessibilityRole="button"
                    key={stickerId}
                    onPress={() => handlePlaceSticker(stickerId)}
                    pressedScale={0.88}
                    style={demoStyles.dockStickerTile}
                    testID={`demo-editor-place-${definition.graphicKey}`}
                  >
                    <StickerPreview graphicKey={definition.graphicKey} ink="white" size={40} />
                  </PressableScale>
                );
              })}
            </ScrollView>
          )}

          {selectedPlacement ? (
            <Text style={demoStyles.dockHint}>
              指で移動、2本指で大きさと向きを変えられます。
            </Text>
          ) : drawing ? (
            <Text style={demoStyles.dockHint}>
              ペンがオンの間、写真の上はスクロールしません。
            </Text>
          ) : null}
        </View>
      </View>
      )}
    </View>
  );
}

const { space } = prototypeTokens;

const styles = StyleSheet.create({
  canvasFit: { alignSelf: 'center' },
  confirmTitle: { color: demoColor.textPrimary, ...ui.type.title },
  header: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  scroll: { flex: 1 },
  segments: { marginBottom: space.md, marginTop: space.md },
  titleInput: {
    color: demoColor.textPrimary,
    flex: 1,
    minHeight: 48,
    minWidth: 0,
    paddingVertical: space.xs,
    ...ui.type.title,
  },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  pageLabel: { color: demoColor.textPrimary, ...ui.type.captionStrong },
});
