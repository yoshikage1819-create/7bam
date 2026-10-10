import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import {
  createLocalDoodleStrokeId,
  normalizePagePoint,
  validateDoodleStroke,
  type DoodlePoint,
  type DoodleStroke,
} from '../doodle/strokeSchema';
import { pointsToSvgPath } from '../doodle/svgPath';
import { doodleMock } from '../mocks/doodle';
import {
  canEditAccess,
  isDoodleDirty,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import {
  bundledStickerCatalog,
  createLocalBundledStickerPlacementId,
  findBundledStickerDefinition,
  provisionalStickerPlacement,
  type BundledStickerGraphicKey,
  type BundledStickerPlacement,
} from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';

type PageBounds = { height: number; width: number };
type ActiveStrokeSession = {
  points: readonly DoodlePoint[];
  released: boolean;
};

type DoodleToolProps = {
  history: LocalDoodleHistoryState;
  onAcknowledgeSave?: () => void;
  onAdoptLatest?: () => void;
  onClearLayer?: () => void;
  onCompleteStroke?: (stroke: DoodleStroke) => void;
  onDiscardLocalChanges?: () => void;
  onEndDrawing?: () => void;
  onPreviewFailure?: () => void;
  onPreviewLockLoss?: () => void;
  onPreviewStaleAcknowledgement?: () => void;
  onRecoverLock?: () => void;
  onRedo?: () => void;
  onRetryConflict?: () => void;
  onRetryFailure?: () => void;
  onSave?: () => void;
  onStartDrawing?: () => void;
  onUndo?: () => void;
  onPlaceBundledSticker?: (placement: BundledStickerPlacement) => void;
  onMoveBundledSticker?: (placementId: string, direction: 'up' | 'down' | 'left' | 'right') => void;
  onScaleBundledSticker?: (placementId: string, direction: 'smaller' | 'larger') => void;
  onRotateBundledSticker?: (placementId: string, direction: 'left' | 'right') => void;
  onMoveBundledStickerZOrder?: (placementId: string, direction: 'backward' | 'forward') => void;
  onRemoveBundledSticker?: (placementId: string) => void;
};

export function DoodleTool({
  history,
  onAcknowledgeSave,
  onAdoptLatest,
  onClearLayer,
  onCompleteStroke,
  onDiscardLocalChanges,
  onEndDrawing,
  onPreviewFailure,
  onPreviewLockLoss,
  onPreviewStaleAcknowledgement,
  onRecoverLock,
  onRedo,
  onRetryConflict,
  onRetryFailure,
  onSave,
  onStartDrawing,
  onUndo,
  onPlaceBundledSticker,
  onMoveBundledSticker,
  onScaleBundledSticker,
  onRotateBundledSticker,
  onMoveBundledStickerZOrder,
  onRemoveBundledSticker,
}: DoodleToolProps) {
  const [activePoints, setActivePoints] = useState<readonly DoodlePoint[]>([]);
  const [inputStatus, setInputStatus] = useState('No active stroke.');
  const [pageBounds, setPageBounds] = useState<PageBounds>({ height: 0, width: 0 });
  const activeStrokeRef = useRef<ActiveStrokeSession | undefined>(undefined);
  const onEndDrawingRef = useRef(onEndDrawing);
  const strokeSequenceRef = useRef(
    history.present.doodleLayer.strokes.reduce(
      (highestOrder, stroke) => Math.max(highestOrder, stroke.createdOrder + 1),
      0,
    ),
  );
  const state = history.state;
  const canEdit = canEditAccess(history.access);
  const hasValidPageBounds = pageBounds.width > 0 && pageBounds.height > 0;
  const isDrawingMode = state === 'drawing';
  const canBeginDrawing = canEdit && state === 'idle' && hasValidPageBounds;
  const canCaptureInput = canEdit && isDrawingMode && hasValidPageBounds;
  const canChangeLayer = canEdit && state === 'idle';
  const canUndo = canChangeLayer && history.past.length > 0;
  const canRedo = canChangeLayer && history.future.length > 0;
  const canClear = canChangeLayer && history.present.doodleLayer.strokes.length > 0;
  const canSave = canChangeLayer && isDoodleDirty(history);
  const disabledReason = getDisabledReason(history);
  const completedPaths = history.present.doodleLayer.strokes.map((stroke) => ({
    path: pointsToSvgPath(stroke.points, pageBounds.width, pageBounds.height),
    strokeId: stroke.strokeId,
  }));
  const activePath = pointsToSvgPath(activePoints, pageBounds.width, pageBounds.height);

  useEffect(() => {
    onEndDrawingRef.current = onEndDrawing;
  }, [onEndDrawing]);

  const discardActiveStroke = useCallback((message: string) => {
    activeStrokeRef.current = undefined;
    setActivePoints([]);
    setInputStatus(message);
  }, []);

  useEffect(() => {
    if (
      (activeStrokeRef.current && (!canEdit || !isDrawingMode)) ||
      (isDrawingMode && !hasValidPageBounds)
    ) {
      discardActiveStroke(canEdit
        ? 'Active stroke was cancelled because drawing mode or Page bounds became unavailable.'
        : 'Active stroke was discarded because the Page lock or lease is no longer editable.');
      onEndDrawing?.();
    }
  }, [canEdit, discardActiveStroke, hasValidPageBounds, isDrawingMode, onEndDrawing]);

  useEffect(
    () => () => {
      activeStrokeRef.current = undefined;
      onEndDrawingRef.current?.();
    },
    [],
  );

  const handlePageLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setPageBounds({
      height: Number.isFinite(height) && height > 0 ? height : 0,
      width: Number.isFinite(width) && width > 0 ? width : 0,
    });
  }, []);

  const pointFromEvent = useCallback(
    (event: GestureResponderEvent, order: number) =>
      normalizePagePoint({
        height: pageBounds.height,
        locationX: event.nativeEvent.locationX,
        locationY: event.nativeEvent.locationY,
        order,
        width: pageBounds.width,
      }),
    [pageBounds.height, pageBounds.width],
  );

  const handleResponderGrant = useCallback(
    (event: GestureResponderEvent) => {
      if (!canCaptureInput) return;
      const point = pointFromEvent(event, 0);
      if (!point) {
        discardActiveStroke('The active stroke was not started because its first point was invalid or outside the Page.');
        return;
      }
      const points = [point] as const;
      activeStrokeRef.current = { points, released: false };
      setActivePoints(points);
      setInputStatus('Active stroke in progress. It is not in Undo history yet.');
    },
    [canCaptureInput, discardActiveStroke, pointFromEvent],
  );

  const handleResponderMove = useCallback(
    (event: GestureResponderEvent) => {
      const activeStroke = activeStrokeRef.current;
      if (!canCaptureInput || !activeStroke || activeStroke.released) return;
      const point = pointFromEvent(event, activeStroke.points.length);
      if (!point) return;
      const points = [...activeStroke.points, point];
      activeStrokeRef.current = { ...activeStroke, points };
      setActivePoints(points);
    },
    [canCaptureInput, pointFromEvent],
  );

  const handleResponderRelease = useCallback(() => {
    const activeStroke = activeStrokeRef.current;
    if (!activeStroke || activeStroke.released) return;
    activeStroke.released = true;
    activeStrokeRef.current = undefined;
    setActivePoints([]);

    if (!canCaptureInput || activeStroke.points.length === 0) {
      setInputStatus('Active stroke was discarded without changing local history.');
      return;
    }

    const sequence = strokeSequenceRef.current;
    const strokeId = createLocalDoodleStrokeId('page', sequence);
    const createdOrder = history.present.doodleLayer.strokes.reduce(
      (highestOrder, stroke) => Math.max(highestOrder, stroke.createdOrder + 1),
      0,
    );
    const points = Object.freeze(activeStroke.points.map((point) => Object.freeze({ ...point })));
    const stroke = strokeId
      ? Object.freeze({ createdOrder, points, strokeId })
      : undefined;
    if (!stroke || !validateDoodleStroke(stroke)) {
      setInputStatus('Active stroke failed local validation and was discarded.');
      return;
    }

    strokeSequenceRef.current += 1;
    onCompleteStroke?.(stroke);
    setInputStatus('Stroke added once to local Undo history. It has not been saved to a Server.');
  }, [canCaptureInput, history.present.doodleLayer.strokes, onCompleteStroke]);

  const handleCancelDrawing = useCallback(
    (message: string) => {
      discardActiveStroke(message);
      onEndDrawing?.();
    },
    [discardActiveStroke, onEndDrawing],
  );

  return (
    <View style={styles.container} testID="editor-page-local-doodle-layer">
      <View
        accessibilityLabel={`Page-local Doodle layer. ${history.present.doodleLayer.strokes.length} completed local stroke${history.present.doodleLayer.strokes.length === 1 ? '' : 's'}. ${isDrawingMode ? 'Drawing mode. Parent scrolling is stopped.' : 'Drawing mode off.'} ${state === 'saving' ? 'Local save request in progress.' : inputStatus}`}
        accessibilityRole="summary"
        accessible
        testID="doodle-layer-summary"
      >
        <Text accessibilityRole="header" style={styles.heading}>Doodle layer</Text>
        <Text style={styles.description}>
          Transparent Page-local SVG layer. Normalized points remain local; SVG paths are derived for the current Page size.
        </Text>
      </View>

      <View
        accessibilityLabel={doodleMock.fixedPen.accessibilityLabel}
        accessibilityRole="text"
        accessible
        style={styles.pen}
        testID="doodle-fixed-pen"
      >
        <Text style={styles.penLabel}>{doodleMock.fixedPen.label}</Text>
        <Text style={styles.penDescription}>One provisional beta pen; pressure and tilt are not used.</Text>
      </View>

      <View
        accessibilityLabel={`Doodle state: ${state}. Local slice only.`}
        accessibilityLiveRegion="polite"
        accessibilityRole={state === 'saving' ? 'progressbar' : 'text'}
        accessible
        style={styles.state}
        testID={`doodle-state-${state}`}
      >
        <Text style={styles.stateLabel}>State: {state}</Text>
        <Text style={styles.stateDescription}>
          Expected local revision: {history.expectedRevision}. {isDoodleDirty(history) ? 'Unsaved local changes.' : 'Matches the last local mock acknowledgement.'}
        </Text>
        <Text style={styles.stateDescription}>{inputStatus}</Text>
        {isDrawingMode ? <Text style={styles.stateDescription}>Drawing mode is on. Parent scrolling is stopped until End drawing mode or cancellation.</Text> : null}
      </View>

      <View
        onLayout={handlePageLayout}
        onMoveShouldSetResponder={() => canCaptureInput}
        onResponderGrant={handleResponderGrant}
        onResponderMove={handleResponderMove}
        onResponderRelease={handleResponderRelease}
        onResponderTerminate={() => handleCancelDrawing('Active stroke was cancelled by responder termination. Local history did not change.')}
        onResponderTerminationRequest={() => true}
        onStartShouldSetResponder={() => canCaptureInput}
        style={styles.pageSurface}
        testID="doodle-page-surface"
      >
        <Text style={styles.pagePlaceholder}>Current Page Photo placeholder</Text>
        <View pointerEvents="none" style={styles.svgOverlay} testID="doodle-svg-overlay">
          <Svg
            accessibilityElementsHidden
            accessible={false}
            height="100%"
            importantForAccessibility="no-hide-descendants"
            viewBox={`0 0 ${pageBounds.width} ${pageBounds.height}`}
            width="100%"
          >
            {completedPaths.map(({ path, strokeId }) =>
              path ? (
                <Path
                  d={path}
                  fill="none"
                  key={strokeId}
                  stroke={color.textPrimary}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={doodleMock.fixedPen.strokeWidth}
                />
              ) : null,
            )}
            {activePath ? (
              <Path
                d={activePath}
                fill="none"
                stroke={color.textPrimary}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={doodleMock.fixedPen.strokeWidth}
                testID="doodle-active-path"
              />
            ) : null}
            {history.present.bundledStickerPlacements
              .slice()
              .sort((left, right) => left.zOrder - right.zOrder || left.placementId.localeCompare(right.placementId))
              .map((placement) => {
                const source = findBundledStickerDefinition(placement.stickerId);
                return source ? (
                  <BundledStickerGraphic
                    height={pageBounds.height}
                    key={placement.placementId}
                    placement={placement}
                    graphicKey={source.graphicKey}
                    width={pageBounds.width}
                  />
                ) : null;
              })}
          </Svg>
        </View>
      </View>

      {isDrawingMode ? (
        <View style={styles.actionRow} testID="doodle-drawing-controls">
          <DoodleButton
            disabled={false}
            disabledReason=""
            hint="Cancels any active unfinished stroke, restores parent scrolling, and returns to local idle state."
            label="End drawing mode"
            onPress={() => handleCancelDrawing('Drawing mode ended. Any unfinished active stroke was discarded.')}
            testID="doodle-end-drawing"
          />
        </View>
      ) : state === 'failed' ? (
        <DoodleFailureActions canEdit={canEdit} onDiscardLocalChanges={onDiscardLocalChanges} onRetryFailure={onRetryFailure} />
      ) : state === 'conflict' ? (
        <DoodleConflictActions canEdit={canEdit} onAdoptLatest={onAdoptLatest} onRetryConflict={onRetryConflict} />
      ) : state === 'read-only' ? (
        <DoodleReadOnlyState history={history} onRecoverLock={onRecoverLock} />
      ) : state === 'saving' ? (
        <View style={styles.actionRow} testID="doodle-saving-actions">
          <DoodleButton disabled={false} disabledReason="" hint="Acknowledges the local mock request only; it does not contact a Server." label="Acknowledge local mock save" onPress={onAcknowledgeSave} testID="doodle-acknowledge-save" />
          <DoodleButton disabled={false} disabledReason="" hint="Enters local conflict without saving or automatically merging changes." label="Preview stale acknowledgement" onPress={onPreviewStaleAcknowledgement} testID="doodle-preview-stale-acknowledgement" />
        </View>
      ) : (
        <>
          <View accessibilityRole="toolbar" style={styles.toolbar} testID="doodle-controls">
            <DoodleButton disabled={!canUndo} disabledReason={disabledReason ?? 'Undo is unavailable because there is no completed local Doodle operation to undo.'} label="Undo" onPress={canUndo ? onUndo : undefined} testID="doodle-undo" />
            <DoodleButton disabled={!canRedo} disabledReason={disabledReason ?? 'Redo is unavailable because there is no local Doodle operation to redo.'} label="Redo" onPress={canRedo ? onRedo : undefined} testID="doodle-redo" />
            <DoodleButton disabled={!canClear} disabledReason={disabledReason ?? 'Clear Doodle layer is unavailable because the local Doodle layer is empty.'} label="Clear Doodle layer" onPress={canClear ? onClearLayer : undefined} testID="doodle-clear-layer" />
          </View>
          <View style={styles.actionRow}>
            <DoodleButton
              disabled={!canBeginDrawing}
              disabledReason={disabledReason ?? (hasValidPageBounds ? 'A confirmed editable Page is required before drawing can start.' : 'Drawing waits for valid Page bounds.')}
              hint="Starts Page-local drawing mode and stops only this Editor parent scroll until drawing ends or is cancelled."
              label="Start drawing mode"
              onPress={canBeginDrawing ? onStartDrawing : undefined}
              testID="doodle-start"
            />
            <DoodleButton disabled={!canSave} disabledReason={disabledReason ?? 'Save local mock is unavailable because there are no unsaved local Doodle changes.'} label="Save local mock" onPress={canSave ? onSave : undefined} testID="doodle-save" />
            <DoodleButton disabled={!canSave} disabledReason={disabledReason ?? 'A local unsaved change is required before local save failure can be previewed.'} label="Preview local save failure" onPress={canSave ? onPreviewFailure : undefined} testID="doodle-preview-failure" />
            <DoodleButton disabled={!canSave} disabledReason={disabledReason ?? 'A local unsaved change is required before stale acknowledgement can be previewed.'} label="Preview local revision conflict" onPress={canSave ? onPreviewStaleAcknowledgement : undefined} testID="doodle-preview-conflict" />
            <DoodleButton disabled={!canEdit} disabledReason={disabledReason ?? 'A confirmed lock is required before local lock loss can be previewed.'} label="Preview local lock loss" onPress={canEdit ? onPreviewLockLoss : undefined} testID="doodle-preview-lock-loss" />
          </View>
        </>
      )}
      <StickerPlacementControls
        canEdit={canEdit}
        hasValidPageBounds={hasValidPageBounds}
        isDrawingMode={isDrawingMode}
        onMove={onMoveBundledSticker}
        onMoveZOrder={onMoveBundledStickerZOrder}
        onPlace={onPlaceBundledSticker}
        onRemove={onRemoveBundledSticker}
        onRotate={onRotateBundledSticker}
        onScale={onScaleBundledSticker}
        placements={history.present.bundledStickerPlacements}
        state={state}
      />
    </View>
  );
}

function BundledStickerGraphic({
  graphicKey,
  height,
  placement,
  width,
}: {
  graphicKey: BundledStickerGraphicKey;
  height: number;
  placement: BundledStickerPlacement;
  width: number;
}) {
  const x = placement.x * width;
  const y = placement.y * height;
  const size = Math.min(width, height) * 0.12;
  const transform = `translate(${x} ${y}) rotate(${placement.rotationDegrees}) scale(${placement.scale})`;
  return (
    <G transform={transform} testID={`bundled-sticker-graphic-${placement.placementId}`}>
      {graphicKey === 'circle-v1' ? (
        <Circle cx={0} cy={0} fill="none" r={size / 2} stroke={color.textPrimary} strokeWidth={2} />
      ) : (
        <Rect fill="none" height={size} stroke={color.textPrimary} strokeWidth={2} width={size} x={-size / 2} y={-size / 2} />
      )}
    </G>
  );
}

function StickerPlacementControls({
  canEdit,
  hasValidPageBounds,
  isDrawingMode,
  onMove,
  onMoveZOrder,
  onPlace,
  onRemove,
  onRotate,
  onScale,
  placements,
  state,
}: {
  canEdit: boolean;
  hasValidPageBounds: boolean;
  isDrawingMode: boolean;
  onMove?: (placementId: string, direction: 'up' | 'down' | 'left' | 'right') => void;
  onMoveZOrder?: (placementId: string, direction: 'backward' | 'forward') => void;
  onPlace?: (placement: BundledStickerPlacement) => void;
  onRemove?: (placementId: string) => void;
  onRotate?: (placementId: string, direction: 'left' | 'right') => void;
  onScale?: (placementId: string, direction: 'smaller' | 'larger') => void;
  placements: readonly BundledStickerPlacement[];
  state: LocalDoodleHistoryState['state'];
}) {
  const [selectedCatalogId, setSelectedCatalogId] = useState<string | undefined>();
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | undefined>();
  const catalogSelectionRef = useRef<string | undefined>(undefined);
  const placementSequenceRef = useRef(0);
  const selectedPlacement = placements.find((placement) => placement.placementId === selectedPlacementId);
  const editable = canEdit && state === 'idle' && !isDrawingMode;
  const canPlace = editable && hasValidPageBounds && Boolean(selectedCatalogId);
  const mutationReason = isDrawingMode
    ? 'End drawing mode before changing Sticker placements.'
    : !canEdit || state !== 'idle'
      ? 'Sticker placements are read-only until the Page lock, lease, and local state are editable.'
      : !hasValidPageBounds
        ? 'Sticker placement waits for valid Page bounds.'
        : 'Select a Page-local Sticker placement first.';

  const selectCatalog = (stickerId: string) => {
    if (isDrawingMode) return;
    catalogSelectionRef.current = stickerId;
    setSelectedCatalogId(stickerId);
  };
  const placeSelected = () => {
    const stickerId = catalogSelectionRef.current;
    if (!stickerId || !canPlace) return;
    const placementId = createLocalBundledStickerPlacementId('page', placementSequenceRef.current);
    if (!placementId) return;
    placementSequenceRef.current += 1;
    catalogSelectionRef.current = undefined;
    setSelectedCatalogId(undefined);
    setSelectedPlacementId(placementId);
    onPlace?.({
      placementId,
      rotationDegrees: 0,
      scale: provisionalStickerPlacement.initialScale,
      stickerId,
      x: provisionalStickerPlacement.initialX,
      y: provisionalStickerPlacement.initialY,
      zOrder: placements.length,
    });
  };
  const runMutation = (operation: () => void) => {
    if (editable && selectedPlacement) operation();
  };

  return (
    <View style={styles.stickerSection} testID="bundled-sticker-placement-controls">
      <View accessibilityLabel={`Provisional local bundled Sticker layer. ${placements.length} Page-local placement${placements.length === 1 ? '' : 's'}. ${selectedPlacement ? `${findBundledStickerDefinition(selectedPlacement.stickerId)?.label ?? 'Unknown fixture'} selected at Page order ${selectedPlacement.zOrder + 1}.` : 'No placement selected.'} Bundled fixtures have no individual attribution.`} accessibilityRole="summary" accessible testID="bundled-sticker-summary">
        <Text accessibilityRole="header" style={styles.heading}>Provisional bundled Stickers</Text>
        <Text style={styles.description}>Code-native local fixtures only. Their current overlay order is provisional and does not decide final Doodle layering.</Text>
      </View>
      <View accessibilityRole="toolbar" style={styles.stickerCatalog}>
        {bundledStickerCatalog.map((definition) => (
          <DoodleButton
            disabled={isDrawingMode}
            disabledReason="End drawing mode before selecting a Sticker fixture."
            hint="Selects a provisional local bundled fixture; it does not add a Member Credit."
            key={definition.stickerId}
            label={definition.label}
            onPress={() => selectCatalog(definition.stickerId)}
            selected={selectedCatalogId === definition.stickerId}
            testID={`bundled-sticker-catalog-${definition.stickerId}`}
          />
        ))}
      </View>
      <DoodleButton disabled={!canPlace} disabledReason={mutationReason} hint="Places the selected provisional fixture once at the provisional Page center." label="Place on Page" onPress={placeSelected} testID="bundled-sticker-place" />
      <View style={styles.stickerPlacementList}>
        {placements
          .slice()
          .sort((left, right) => left.zOrder - right.zOrder || left.placementId.localeCompare(right.placementId))
          .map((placement) => {
            const definition = findBundledStickerDefinition(placement.stickerId);
            const selected = placement.placementId === selectedPlacementId;
            return <DoodleButton disabled={false} disabledReason="" hint={`Selects Page order ${placement.zOrder + 1} for non-gesture local controls.`} key={placement.placementId} label={`${definition?.label ?? 'Unknown fixture'}, Page order ${placement.zOrder + 1}`} onPress={() => setSelectedPlacementId(placement.placementId)} selected={selected} testID={`bundled-sticker-select-${placement.placementId}`} />;
          })}
      </View>
      <View accessibilityRole="toolbar" style={styles.toolbar}>
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Move Sticker up" onPress={() => runMutation(() => onMove?.(selectedPlacement!.placementId, 'up'))} testID="bundled-sticker-move-up" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Move Sticker down" onPress={() => runMutation(() => onMove?.(selectedPlacement!.placementId, 'down'))} testID="bundled-sticker-move-down" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Move Sticker left" onPress={() => runMutation(() => onMove?.(selectedPlacement!.placementId, 'left'))} testID="bundled-sticker-move-left" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Move Sticker right" onPress={() => runMutation(() => onMove?.(selectedPlacement!.placementId, 'right'))} testID="bundled-sticker-move-right" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Make Sticker smaller" onPress={() => runMutation(() => onScale?.(selectedPlacement!.placementId, 'smaller'))} testID="bundled-sticker-scale-down" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Make Sticker larger" onPress={() => runMutation(() => onScale?.(selectedPlacement!.placementId, 'larger'))} testID="bundled-sticker-scale-up" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Rotate Sticker left" onPress={() => runMutation(() => onRotate?.(selectedPlacement!.placementId, 'left'))} testID="bundled-sticker-rotate-left" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Rotate Sticker right" onPress={() => runMutation(() => onRotate?.(selectedPlacement!.placementId, 'right'))} testID="bundled-sticker-rotate-right" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Move Sticker one layer back" onPress={() => runMutation(() => onMoveZOrder?.(selectedPlacement!.placementId, 'backward'))} testID="bundled-sticker-z-backward" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} label="Move Sticker one layer forward" onPress={() => runMutation(() => onMoveZOrder?.(selectedPlacement!.placementId, 'forward'))} testID="bundled-sticker-z-forward" />
        <DoodleButton disabled={!editable || !selectedPlacement} disabledReason={mutationReason} hint="Removes only this Page-local placement. The bundled source remains available and Undo can restore it." label="Remove from Page" onPress={() => runMutation(() => onRemove?.(selectedPlacement!.placementId))} testID="bundled-sticker-remove" />
      </View>
    </View>
  );
}

function DoodleFailureActions({ canEdit, onDiscardLocalChanges, onRetryFailure }: { canEdit: boolean; onDiscardLocalChanges?: () => void; onRetryFailure?: () => void }) {
  return (
    <View style={styles.failure} testID="doodle-failed">
      <View accessibilityLabel={doodleMock.failed.accessibilityLabel} accessibilityRole="alert" accessible>
        <Text style={styles.failureTitle}>Local save failed</Text>
        <Text style={styles.stateDescription}>{doodleMock.failed.description}</Text>
      </View>
      <View style={styles.actionRow}>
        <DoodleButton disabled={!canEdit} disabledReason="Retry is unavailable because this Page is read-only." hint={doodleMock.failed.retryAccessibilityHint} label="Retry local mock" onPress={canEdit ? onRetryFailure : undefined} testID="doodle-retry" />
        <DoodleButton disabled={!canEdit} disabledReason="Discard is unavailable because this Page is read-only." hint={doodleMock.failed.discardAccessibilityHint} label="Discard local changes" onPress={canEdit ? onDiscardLocalChanges : undefined} testID="doodle-discard" />
      </View>
    </View>
  );
}

function DoodleConflictActions({ canEdit, onAdoptLatest, onRetryConflict }: { canEdit: boolean; onAdoptLatest?: () => void; onRetryConflict?: () => void }) {
  return (
    <View style={styles.failure} testID="doodle-conflict">
      <View accessibilityLabel={doodleMock.conflict.accessibilityLabel} accessibilityRole="alert" accessible>
        <Text style={styles.failureTitle}>Local revision conflict</Text>
        <Text style={styles.stateDescription}>{doodleMock.conflict.description}</Text>
      </View>
      <View style={styles.actionRow}>
        <DoodleButton disabled={!canEdit} disabledReason="Retry is unavailable because this Page is read-only." hint={doodleMock.conflict.retryAccessibilityHint} label="Retry matching local revision" onPress={canEdit ? onRetryConflict : undefined} testID="doodle-conflict-retry" />
        <DoodleButton disabled={!canEdit} disabledReason="Adopt latest is unavailable because this Page is read-only." hint={doodleMock.conflict.discardAccessibilityHint} label="Adopt latest and discard local changes" onPress={canEdit ? onAdoptLatest : undefined} testID="doodle-adopt-latest" />
      </View>
    </View>
  );
}

function DoodleReadOnlyState({ history, onRecoverLock }: { history: LocalDoodleHistoryState; onRecoverLock?: () => void }) {
  const canRecover = history.errorReason === 'lock-lost' && history.access.zineStatus !== 'completed';
  return (
    <View style={styles.failure} testID="doodle-read-only">
      <Text style={styles.readOnlyDescription} testID="doodle-read-only-reason">{readOnlyDescription(history)}</Text>
      {canRecover ? <DoodleButton disabled={false} disabledReason="" hint="Checks the local fixture revision against the expected revision; no automatic merge occurs." label="Recover local mock after lock loss" onPress={onRecoverLock} testID="doodle-recover-lock" /> : null}
    </View>
  );
}

function getDisabledReason(history: LocalDoodleHistoryState) {
  if (history.state === 'saving') return 'Doodle controls are unavailable while the local mock is saving.';
  if (history.state === 'conflict') return 'Doodle controls are unavailable until the local revision conflict is resolved.';
  if (history.state === 'read-only') return readOnlyDescription(history);
  if (history.state === 'drawing') return 'End drawing mode before changing Doodle history.';
  return undefined;
}

function readOnlyDescription(history: LocalDoodleHistoryState) {
  switch (history.errorReason) {
    case 'completed': return doodleMock.readOnlyDescriptions.completed;
    case 'lease-unavailable': return 'The local mock lease cannot be confirmed, so Doodle is read-only and unsaved work is not reported as saved.';
    case 'lock-lost': return 'The Page lock was lost in this local mock. Doodle is read-only; unsaved changes remain unsaved until recovery confirms the expected revision.';
    case 'lock-unavailable': return doodleMock.readOnlyDescriptions.unknown;
    case 'screen-unavailable': return 'The outer Editor screen is not ready, so Doodle is read-only.';
    default: return doodleMock.readOnlyDescriptions[history.access.lockStatus];
  }
}

function DoodleButton({ disabled, disabledReason, hint, label, onPress, selected, testID }: { disabled: boolean; disabledReason: string; hint?: string; label: string; onPress?: () => void; selected?: boolean; testID: string }) {
  return (
    <Pressable accessibilityHint={disabled ? disabledReason : hint} accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} style={[styles.button, disabled ? styles.buttonDisabled : null, selected ? styles.buttonSelected : null]} testID={testID}>
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  container: { borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: StyleSheet.hairlineWidth, marginTop: space.lg, padding: space.md },
  heading: { color: color.textPrimary, ...type.stateTitle },
  description: { color: color.textSecondary, marginTop: space.xs, ...type.body },
  pen: { borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: StyleSheet.hairlineWidth, marginTop: space.md, padding: space.sm },
  penLabel: { color: color.textPrimary, ...type.action },
  penDescription: { color: color.textSecondary, marginTop: space.xs, ...type.context },
  state: { marginTop: space.md },
  stateLabel: { color: color.textPrimary, ...type.action },
  stateDescription: { color: color.textSecondary, marginTop: space.xs, ...type.body },
  pageSurface: { backgroundColor: color.todayThemeSurface, borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: StyleSheet.hairlineWidth, height: 220, marginTop: space.md, overflow: 'hidden', position: 'relative' },
  pagePlaceholder: { color: color.textSecondary, padding: space.md, ...type.context },
  svgOverlay: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  toolbar: { gap: space.sm, marginTop: space.md },
  stickerSection: { borderTopColor: color.textSecondary, borderTopWidth: StyleSheet.hairlineWidth, marginTop: space.lg, paddingTop: space.md },
  stickerCatalog: { gap: space.sm, marginTop: space.md },
  stickerPlacementList: { gap: space.sm, marginTop: space.md },
  actionRow: { gap: space.sm, marginTop: space.md },
  button: { alignItems: 'center', backgroundColor: color.textPrimary, borderRadius: radius.action, justifyContent: 'center', minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm },
  buttonDisabled: { opacity: 0.45 },
  buttonSelected: { borderColor: color.onActionPrimary, borderWidth: 2 },
  buttonLabel: { color: color.onActionPrimary, textAlign: 'center', ...type.body },
  failure: { marginTop: space.md },
  failureTitle: { color: color.textPrimary, ...type.action },
  readOnlyDescription: { color: color.textSecondary, marginTop: space.md, ...type.body },
});
