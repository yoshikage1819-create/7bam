// The drawing tools shared by the ZINE Page editor and the layer on a post:
// pen (colour, size, eraser), black / white ink for Stickers and words,
// handwritten words, Stickers, Undo / Redo and clearing the lines. The caller owns the history and how it is saved.

import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { StickerPreview, WordsMark } from '../demo/DemoPageCanvas';
import { DemoButton, DemoIconButton, demoStyles } from '../demo/demoUi';
import { penColorNames, penColorOfInk, penColorValues, penSizeNames } from '../doodle/brush';
import {
  createLocalDoodleStrokeId,
  penColors,
  penSizes,
  type DoodlePoint,
  type InkColor,
  type PenColor,
  type PenSize,
} from '../doodle/strokeSchema';
import { choicePen } from '../demo/pageImage';
import type { LocalDoodleHistoryAction, LocalDoodleHistoryState } from '../mocks/doodleHistory';
import { stickerDisplayNames } from '../stickers/stickerGraphics';
import {
  cleanHandText,
  createLocalBundledStickerPlacementId,
  findBundledStickerDefinition,
  handTextMaxLength,
  handTextStickerId,
  isInkedSticker,
  provisionalStickerPlacement,
  stickerTrayGroups,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import { PressableScale, ui } from '../ui/kit';

const { space } = prototypeTokens;

export function createEditorSessionId() {
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// Tool state and the actions that turn a gesture into history actions.
export function useDecorationTools({
  applyActions,
  applyIdle,
  defaultInk,
  getPresent,
  snapshot,
}: {
  applyActions: (actions: readonly LocalDoodleHistoryAction[]) => void;
  // Applies one action with the pen off, turning it back on afterwards.
  applyIdle: (action: LocalDoodleHistoryAction) => void;
  // The ink until one is chosen in this visit.
  defaultInk: InkColor;
  // The newest snapshot, read at the moment of the gesture.
  getPresent: () => PageDecorationSnapshot | undefined;
  // What is on screen, for the selected Sticker.
  snapshot: PageDecorationSnapshot;
}) {
  // Unique per editing session so stroke and placement ids never collide with
  // ones another session already saved.
  const [sessionId] = useState(createEditorSessionId);
  const sequenceRef = useRef(0);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | undefined>();
  const [inkChoice, setInkChoice] = useState<InkColor | undefined>();
  const [penColorChoice, setPenColorChoice] = useState<PenColor | undefined>();
  const [penSize, setPenSize] = useState<PenSize>('medium');
  const [erasing, setErasing] = useState(false);
  // The tab of the Sticker tray on show.
  const [trayGroupId, setTrayGroupId] = useState(stickerTrayGroups[0].id);
  // Handwritten words being typed, before they are placed.
  const [wordsDraft, setWordsDraft] = useState<string | undefined>();

  const ink: InkColor = inkChoice ?? defaultInk;
  const penColor: PenColor = penColorChoice ?? penColorOfInk(defaultInk);
  const drawingPen = choicePen(penColor, penSize, undefined);
  const selectedPlacement = snapshot.bundledStickerPlacements.find(
    (placement) => placement.placementId === selectedPlacementId,
  );

  const completeStroke = (points: readonly DoodlePoint[]) => {
    const present = getPresent();
    if (!present) return;
    const strokeId = createLocalDoodleStrokeId(sessionId, sequenceRef.current);
    if (!strokeId) return;
    sequenceRef.current += 1;
    const createdOrder = present.doodleLayer.strokes.reduce(
      (highest, stroke) => Math.max(highest, stroke.createdOrder + 1),
      0,
    );
    applyActions([
      { stroke: { color: penColor, createdOrder, points, size: penSize, strokeId }, type: 'complete-stroke' },
    ]);
  };

  const eraseStrokes = (strokeIds: readonly string[]) => {
    if (strokeIds.length > 0) applyActions([{ strokeIds, type: 'erase-strokes' }]);
  };

  // Picking a colour or a size goes back from the eraser to the pen.
  const choosePenColor = (next: PenColor) => {
    setPenColorChoice(next);
    setErasing(false);
  };
  const choosePenSize = (next: PenSize) => {
    setPenSize(next);
    setErasing(false);
  };

  const placeSticker = (stickerId: string, text?: string) => {
    const present = getPresent();
    if (!present) return;
    const placementId = createLocalBundledStickerPlacementId(sessionId, sequenceRef.current);
    if (!placementId) return;
    sequenceRef.current += 1;
    // Stickers are arranged with the pen off so taps select instead of drawing.
    applyActions([
      { type: 'finish-drawing' },
      {
        placement: {
          ...(isInkedSticker(stickerId) ? { ink } : {}),
          placementId,
          rotationDegrees: 0,
          scale: provisionalStickerPlacement.initialScale,
          stickerId,
          ...(text === undefined ? {} : { text }),
          // Each new Sticker lands a little further along so none hides another.
          x: provisionalStickerPlacement.initialX + (((present.bundledStickerPlacements.length + 2) % 5) - 2) * 0.07,
          y: provisionalStickerPlacement.initialY + (((present.bundledStickerPlacements.length + 1) % 3) - 1) * 0.07,
          zOrder: present.bundledStickerPlacements.length,
        },
        type: 'place-bundled-sticker',
      },
    ]);
    setSelectedPlacementId(placementId);
  };

  const placeWords = () => {
    const text = cleanHandText(wordsDraft ?? '');
    if (!text) return;
    placeSticker(handTextStickerId, text);
    setWordsDraft(undefined);
  };

  // One switch for the pen, new Stickers and words, and the selected one.
  const switchInk = () => {
    const next: InkColor = ink === 'black' ? 'white' : 'black';
    setInkChoice(next);
    if (selectedPlacement && isInkedSticker(selectedPlacement.stickerId)) {
      applyIdle({ ink: next, placementId: selectedPlacement.placementId, type: 'set-bundled-sticker-ink' });
    }
  };

  return {
    applyActions,
    applyIdle,
    choosePenColor,
    choosePenSize,
    completeStroke,
    drawingPen,
    eraseStrokes,
    erasing,
    ink,
    penColor,
    penSize,
    setErasing,
    placeSticker,
    placeWords,
    selectedPlacement,
    selectedPlacementId,
    setSelectedPlacementId,
    setWordsDraft,
    switchInk,
    setTrayGroupId,
    trayGroupId,
    wordsDraft,
  };
}

export type DecorationTools = ReturnType<typeof useDecorationTools>;

// The dock under the canvas. testIDs keep the group-editor- prefix in both
// editors, so the same checks drive either one.
export function DecorationDock({
  drawing,
  history,
  sheet = false,
  strokeCount,
  tools,
}: {
  drawing: boolean;
  history: LocalDoodleHistoryState;
  // Rounded on top, as a sheet over a dark screen.
  sheet?: boolean;
  strokeCount: number;
  tools: DecorationTools;
}) {
  const {
    applyActions,
    applyIdle,
    choosePenColor,
    choosePenSize,
    erasing,
    ink,
    penColor,
    penSize,
    placeSticker,
    setErasing,
    placeWords,
    selectedPlacement,
    setSelectedPlacementId,
    setTrayGroupId,
    setWordsDraft,
    switchInk,
    trayGroupId,
    wordsDraft,
  } = tools;
  const trayGroup = stickerTrayGroups.find((group) => group.id === trayGroupId) ?? stickerTrayGroups[0];
  return (
    <View style={[demoStyles.dock, sheet ? styles.sheet : null]}>
      <View style={demoStyles.dockInner}>
        <View style={demoStyles.dockToolbar}>
          <DemoIconButton
            accessibilityHint={
              drawing
                ? 'ペンをオフにして、画面をスクロールできるようにします。'
                : '写真の上に指やマウスで線を描けるようにします。'
            }
            icon="pen"
            label="ペン"
            onPress={() => applyActions([{ type: drawing ? 'finish-drawing' : 'start-drawing' }])}
            selected={drawing}
            testID="group-editor-pen"
          />
          {drawing ? (
            <DemoIconButton
              accessibilityHint="なぞった線をまるごと消します。もう一度押すとペンにもどります。"
              icon="eraser"
              label="消しゴム"
              onPress={() => setErasing(!erasing)}
              selected={erasing}
              testID="group-editor-eraser"
            />
          ) : (
            <InkSwitch ink={ink} onPress={switchInk} />
          )}
          <View style={demoStyles.dockSpacer} />
          <DemoIconButton
            disabled={history.past.length === 0}
            icon="undo"
            label="もどす"
            onPress={() => applyIdle({ type: 'undo' })}
            testID="group-editor-undo"
          />
          <DemoIconButton
            disabled={history.future.length === 0}
            icon="redo"
            label="やりなおす"
            onPress={() => applyIdle({ type: 'redo' })}
            testID="group-editor-redo"
          />
          <DemoIconButton
            accessibilityHint="線をすべて消します。「もどす」で元に戻せます。"
            disabled={strokeCount === 0}
            icon="trash"
            label="線をぜんぶ消す"
            onPress={() => applyIdle({ type: 'clear' })}
            testID="group-editor-clear"
          />
        </View>

        {drawing && !selectedPlacement ? (
          <PenPanel
            color={penColor}
            erasing={erasing}
            onColor={choosePenColor}
            onSize={choosePenSize}
            size={penSize}
          />
        ) : wordsDraft !== undefined && !selectedPlacement ? (
          <View style={styles.wordsRow} testID="group-editor-words">
            <TextInput
              accessibilityLabel="手書きで置くことば"
              autoFocus
              maxLength={handTextMaxLength}
              onChangeText={setWordsDraft}
              onSubmitEditing={placeWords}
              placeholder="ことばを入れる"
              placeholderTextColor={ui.color.inkSoft}
              returnKeyType="done"
              style={styles.wordsInput}
              testID="group-editor-words-input"
              value={wordsDraft}
            />
            <DemoButton
              disabled={cleanHandText(wordsDraft).length === 0}
              label="置く"
              onPress={placeWords}
              testID="group-editor-words-place"
              variant="primary"
            />
            <DemoButton
              label="やめる"
              onPress={() => setWordsDraft(undefined)}
              testID="group-editor-words-cancel"
              variant="quiet"
            />
          </View>
        ) : selectedPlacement ? (
          <View style={demoStyles.dockStickerControls} testID="group-editor-sticker-controls">
            <DemoButton
              label="完了"
              onPress={() => setSelectedPlacementId(undefined)}
              testID="group-editor-sticker-done"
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
              ).map(([label, hint, action]) => (
                <DemoButton
                  accessibilityLabel={hint}
                  key={hint}
                  label={label}
                  onPress={() =>
                    applyIdle({
                      ...action,
                      placementId: selectedPlacement.placementId,
                    } as LocalDoodleHistoryAction)
                  }
                  testID={`group-editor-sticker-${action.type}-${action.direction}`}
                />
              ))}
              <DemoButton
                accessibilityHint="このStickerをはがします。「もどす」で元に戻せます。"
                label="はがす"
                onPress={() => {
                  applyIdle({
                    placementId: selectedPlacement.placementId,
                    type: 'remove-bundled-sticker',
                  });
                  setSelectedPlacementId(undefined);
                }}
                testID="group-editor-sticker-remove"
              />
            </ScrollView>
          </View>
        ) : (
          <View style={styles.tray}>
          <ScrollView
            contentContainerStyle={styles.trayTabs}
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            {stickerTrayGroups.map((group) => {
              const selected = group.id === trayGroup.id;
              return (
                <PressableScale
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  key={group.id}
                  onPress={() => setTrayGroupId(group.id)}
                  pressedScale={0.94}
                  style={[styles.trayTab, selected ? styles.trayTabSelected : null]}
                  testID={`group-editor-tray-${group.id}`}
                >
                  <Text style={[styles.trayTabText, selected ? styles.trayTabTextSelected : null]}>
                    {group.label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
          <ScrollView
            contentContainerStyle={demoStyles.dockStickerTray}
            horizontal
            key={trayGroup.id}
            showsHorizontalScrollIndicator={false}
            testID="group-editor-sticker-tray"
          >
            <PressableScale
              accessibilityHint="入れたことばを手書きの文字で置きます。"
              accessibilityLabel="手書きの文字を置く"
              accessibilityRole="button"
              onPress={() => {
                applyActions([{ type: 'finish-drawing' }]);
                setWordsDraft('');
              }}
              pressedScale={0.88}
              style={[demoStyles.dockStickerTile, inkTile(ink)]}
              testID="group-editor-words-open"
            >
              {/* An outline of 文字, so opening the tray does not load the font. */}
              <WordsMark color={ink === 'black' ? '#111111' : '#FFFFFF'} />
            </PressableScale>
            {trayGroup.stickerIds.map((stickerId) => {
              const definition = findBundledStickerDefinition(stickerId);
              if (!definition) return null;
              return (
                <PressableScale
                  accessibilityHint="まんなかに置きます。置いたあと、指で動かせます。"
                  accessibilityLabel={`${stickerDisplayNames[definition.graphicKey]}のStickerを置く`}
                  accessibilityRole="button"
                  key={stickerId}
                  onPress={() => placeSticker(stickerId)}
                  pressedScale={0.88}
                  // Inked marks follow the ink; coloured artwork sits on a neutral grey.
                  style={[demoStyles.dockStickerTile, isInkedSticker(stickerId) ? inkTile(ink) : styles.boardTile]}
                  testID={`group-editor-place-${definition.graphicKey}`}
                >
                  <StickerPreview graphicKey={definition.graphicKey} ink={ink} size={40} />
                </PressableScale>
              );
            })}
          </ScrollView>
          </View>
        )}

      </View>
    </View>
  );
}

// The pen's colours and sizes, shown while the pen is on.
function PenPanel({
  color,
  erasing,
  onColor,
  onSize,
  size,
}: {
  color: PenColor;
  erasing: boolean;
  onColor: (color: PenColor) => void;
  onSize: (size: PenSize) => void;
  size: PenSize;
}) {
  const dots: Record<PenSize, number> = { bold: 16, medium: 10, thin: 5 };
  return (
    <View style={styles.penPanel} testID="group-editor-pen-panel">
      <ScrollView
        contentContainerStyle={styles.penColors}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.penColorScroll}
      >
        {penColors.map((option) => {
          const selected = !erasing && option === color;
          return (
            <PressableScale
              accessibilityLabel={`ペンの色：${penColorNames[option]}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option}
              onPress={() => onColor(option)}
              pressedScale={0.85}
              style={[styles.swatchRing, selected ? styles.swatchRingSelected : null]}
              testID={`group-editor-pen-color-${option}`}
            >
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: penColorValues[option] },
                  option === 'white' ? styles.swatchEdge : null,
                ]}
              />
            </PressableScale>
          );
        })}
      </ScrollView>
      <View style={styles.penSizes}>
        {penSizes.map((option) => {
          const selected = !erasing && option === size;
          return (
            <PressableScale
              accessibilityLabel={`ペンの太さ：${penSizeNames[option]}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option}
              onPress={() => onSize(option)}
              pressedScale={0.85}
              style={[styles.sizeTile, selected ? styles.sizeTileSelected : null]}
              testID={`group-editor-pen-size-${option}`}
            >
              <View
                style={{
                  backgroundColor: selected ? '#FFFFFF' : ui.color.ink,
                  borderRadius: dots[option] / 2,
                  height: dots[option],
                  width: dots[option],
                }}
              />
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

// Black ink is shown on a paper-coloured tile, white ink on a dark one.
function inkTile(ink: InkColor) {
  return ink === 'black' ? styles.paperTile : null;
}

// The ink of the pen, new Stickers and words: one tap swaps black and white.
function InkSwitch({ ink, onPress }: { ink: InkColor; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityHint="黒と白を切りかえます。選んでいるStickerや文字の色も変わります。"
      accessibilityLabel={`インクの色：${ink === 'black' ? '黒' : '白'}`}
      accessibilityRole="button"
      onPress={onPress}
      pressedScale={0.9}
      style={styles.inkSwitch}
      testID="group-editor-ink"
    >
      <View style={[styles.inkDot, ink === 'black' ? styles.inkDotBlack : styles.inkDotWhite]} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: ui.radius.sheet, borderTopRightRadius: ui.radius.sheet, borderTopWidth: 0 },
  inkDot: { borderRadius: 11, height: 22, width: 22 },
  inkDotBlack: { backgroundColor: '#111111' },
  inkDotWhite: { backgroundColor: '#FFFFFF', borderColor: '#111111', borderWidth: 2 },
  inkSwitch: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  boardTile: { backgroundColor: '#C9C9C6' },
  paperTile: { backgroundColor: '#F2EFE8' },
  tray: { gap: space.xs },
  trayTab: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  trayTabSelected: { backgroundColor: ui.color.ink },
  trayTabText: { color: ui.color.inkSoft, fontSize: 13, fontWeight: '700' },
  trayTabTextSelected: { color: '#FFFFFF' },
  trayTabs: { gap: 2, paddingRight: space.md },
  penColorScroll: { flex: 1, minWidth: 0 },
  penColors: { alignItems: 'center', gap: 2, paddingRight: space.sm },
  penPanel: { alignItems: 'center', flexDirection: 'row', gap: space.sm, minHeight: 60 },
  penSizes: { flexDirection: 'row', gap: 4 },
  sizeTile: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  sizeTileSelected: { backgroundColor: ui.color.ink, borderColor: ui.color.ink },
  swatch: { borderRadius: 12, height: 24, width: 24 },
  swatchEdge: { borderColor: 'rgba(0, 0, 0, 0.35)', borderWidth: 1 },
  swatchRing: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: 17,
    borderWidth: 2,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  swatchRingSelected: { borderColor: ui.color.ink },
  wordsInput: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 12,
    borderWidth: 1,
    color: ui.color.ink,
    flex: 1,
    fontSize: 16, // 16px minimum: iOS Safari zooms the page into smaller inputs.
    minHeight: 48,
    minWidth: 0,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  wordsRow: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
});
