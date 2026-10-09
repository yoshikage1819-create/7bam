import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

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
  bundledStickerCatalog,
  createLocalBundledStickerPlacementId,
  provisionalStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import { DemoPageCanvas } from './DemoPageCanvas';
import { demoZineTitleMaxLength, type DemoPhoto, type DemoZine } from './demoState';
import { DemoButton, DemoNotice, demoColor, demoStyles } from './demoUi';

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

const stickerLabels: Record<string, string> = {
  'circle-v1': '○',
  'square-v1': '□',
};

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
          x: provisionalStickerPlacement.initialX,
          y: provisionalStickerPlacement.initialY,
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

  return (
    <ScrollView
      contentContainerStyle={demoStyles.content}
      scrollEnabled={!drawing}
      style={demoStyles.screen}
      testID="demo-editor"
    >
      <View style={styles.header}>
        <DemoButton
          label="← ZINE一覧へ"
          onPress={onBack}
          testID="demo-editor-back"
          variant="quiet"
        />
        <Text style={demoStyles.context}>編集中・{pageLabel}</Text>
      </View>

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

      {photo ? (
        <DemoPageCanvas
          accessibilityLabel={`ページ${pageIndex + 1}。線${strokeCount}本、Sticker${snapshot.bundledStickerPlacements.length}個。${drawing ? 'ペンで描けます。' : 'Stickerをタップで選べます。'}`}
          drawing={drawing}
          onCompleteStroke={handleCompleteStroke}
          onSelectPlacement={setSelectedPlacementId}
          photoUri={photo.uri}
          selectedPlacementId={selectedPlacementId}
          snapshot={snapshot}
          testID="demo-editor-canvas"
        />
      ) : (
        <DemoNotice role="alert">このページの写真を表示できません。</DemoNotice>
      )}

      <View style={demoStyles.row}>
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
          selected={drawing}
          testID="demo-editor-pen"
        />
        <DemoButton
          disabled={history.past.length === 0}
          label="もどす"
          onPress={() => dispatchIdle({ type: 'undo' })}
          testID="demo-editor-undo"
        />
        <DemoButton
          disabled={history.future.length === 0}
          label="やりなおす"
          onPress={() => dispatchIdle({ type: 'redo' })}
          testID="demo-editor-redo"
        />
        <DemoButton
          accessibilityHint="このページの線をすべて消します。「もどす」で元に戻せます。"
          disabled={strokeCount === 0}
          label="線をぜんぶ消す"
          onPress={() => dispatchIdle({ type: 'clear' })}
          testID="demo-editor-clear"
        />
      </View>
      {drawing ? (
        <Text style={demoStyles.body}>
          ペンがオンのあいだは画面をスクロールしません。
        </Text>
      ) : null}

      <View style={demoStyles.section}>
        <Text style={demoStyles.context}>Sticker</Text>
        <View style={demoStyles.row}>
          {bundledStickerCatalog.map((definition) => (
            <DemoButton
              key={definition.stickerId}
              label={`${stickerLabels[definition.graphicKey] ?? definition.label} を置く`}
              onPress={() => handlePlaceSticker(definition.stickerId)}
              testID={`demo-editor-place-${definition.graphicKey}`}
            />
          ))}
        </View>
        {selectedPlacement ? (
          <View style={demoStyles.row} testID="demo-editor-sticker-controls">
            {(
              [
                ['←', 'Stickerを左へ', { direction: 'left', type: 'move-bundled-sticker' }],
                ['↑', 'Stickerを上へ', { direction: 'up', type: 'move-bundled-sticker' }],
                ['↓', 'Stickerを下へ', { direction: 'down', type: 'move-bundled-sticker' }],
                ['→', 'Stickerを右へ', { direction: 'right', type: 'move-bundled-sticker' }],
                ['大きく', 'Stickerを大きく', { direction: 'larger', type: 'scale-bundled-sticker' }],
                ['小さく', 'Stickerを小さく', { direction: 'smaller', type: 'scale-bundled-sticker' }],
                ['↺', 'Stickerを左に回す', { direction: 'left', type: 'rotate-bundled-sticker' }],
                ['↻', 'Stickerを右に回す', { direction: 'right', type: 'rotate-bundled-sticker' }],
              ] as const
            ).map(([label, hint, action]) => (
              <DemoButton
                accessibilityHint={hint}
                key={hint}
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
          </View>
        ) : snapshot.bundledStickerPlacements.length > 0 ? (
          <Text style={demoStyles.body}>
            ペンをオフにして、動かしたいStickerをタップしてください。
          </Text>
        ) : null}
      </View>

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
            <Text style={demoStyles.title}>このZINEを完成させますか？</Text>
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
  );
}

const { space, type } = prototypeTokens;

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  titleInput: {
    borderBottomColor: demoColor.hairline,
    borderBottomWidth: 1,
    color: demoColor.textPrimary,
    marginBottom: space.md,
    marginTop: space.sm,
    paddingVertical: space.xs,
    ...type.stateTitle,
  },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  pageLabel: { color: demoColor.textPrimary, ...type.body },
});
