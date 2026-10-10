import { useCallback, useRef, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { normalizePagePoint, type DoodlePoint } from '../doodle/strokeSchema';
import { pointsToSvgPath } from '../doodle/svgPath';
import { stickerGraphics } from '../stickers/stickerGraphics';
import {
  findBundledStickerDefinition,
  type BundledStickerGraphicKey,
  type BundledStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { ui } from '../ui/kit';
import { demoColor } from './demoUi';

type DemoPageCanvasProps = {
  accessibilityLabel: string;
  drawing?: boolean;
  onCompleteStroke?: (points: readonly DoodlePoint[]) => void;
  // Called once when a Sticker drag ends, with the page-normalized position.
  onMovePlacement?: (placementId: string, x: number, y: number) => void;
  onSelectPlacement?: (placementId: string | undefined) => void;
  photoUri: string;
  selectedPlacementId?: string;
  snapshot: PageDecorationSnapshot;
  testID: string;
};

// The fixed pen and stickers are drawn light-on-dark-outline so they stay
// readable on any photo without offering a color choice.
const penColor = '#FFFFFF';
const outlineColor = 'rgba(23, 23, 23, 0.55)';
const penWidth = 4;
const outlineWidth = 7;
const stickerSizeRatio = 0.22;
const stickerBorderWidth = 9;
const tapSelectRadius = 0.14;
const tapMovementLimit = 0.02;

export function DemoPageCanvas({
  accessibilityLabel,
  drawing = false,
  onCompleteStroke,
  onMovePlacement,
  onSelectPlacement,
  photoUri,
  selectedPlacementId,
  snapshot,
  testID,
}: DemoPageCanvasProps) {
  const [bounds, setBounds] = useState({ height: 0, width: 0 });
  const [activePoints, setActivePoints] = useState<readonly DoodlePoint[]>([]);
  const activePointsRef = useRef<readonly DoodlePoint[] | undefined>(undefined);
  const [dragPosition, setDragPosition] = useState<DragPosition | undefined>();
  const dragRef = useRef<DragStart | undefined>(undefined);
  // Mirrors dragPosition so a release right after a move still sees it.
  const dragPositionRef = useRef<DragPosition | undefined>(undefined);
  const hasBounds = bounds.width > 0 && bounds.height > 0;
  const interactive = hasBounds && (drawing || Boolean(onSelectPlacement));

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setBounds({
      height: Number.isFinite(height) && height > 0 ? height : 0,
      width: Number.isFinite(width) && width > 0 ? width : 0,
    });
  }, []);

  const pointFromEvent = (event: GestureResponderEvent, order: number) =>
    normalizePagePoint({
      height: bounds.height,
      locationX: event.nativeEvent.locationX,
      locationY: event.nativeEvent.locationY,
      order,
      width: bounds.width,
    });

  const handleGrant = (event: GestureResponderEvent) => {
    const point = pointFromEvent(event, 0);
    activePointsRef.current = point ? [point] : undefined;
    if (drawing) {
      setActivePoints(point ? [point] : []);
      return;
    }
    // A touch that starts on a Sticker drags it; anywhere else stays a tap.
    const placementId = point && onMovePlacement ? findPlacementAt(snapshot, point) : undefined;
    const placement = snapshot.bundledStickerPlacements.find(
      (candidate) => candidate.placementId === placementId,
    );
    dragRef.current =
      point && placement
        ? { origin: { x: placement.x, y: placement.y }, placementId: placement.placementId, start: point }
        : undefined;
  };

  const handleMove = (event: GestureResponderEvent) => {
    const points = activePointsRef.current;
    if (!points) return;
    const point = pointFromEvent(event, points.length);
    if (!point) return;
    const next = [...points, point];
    activePointsRef.current = next;
    if (drawing) {
      setActivePoints(next);
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    const deltaX = point.x - drag.start.x;
    const deltaY = point.y - drag.start.y;
    if (
      !dragPositionRef.current &&
      Math.abs(deltaX) <= tapMovementLimit &&
      Math.abs(deltaY) <= tapMovementLimit
    ) {
      return;
    }
    const position = {
      placementId: drag.placementId,
      x: clampUnit(drag.origin.x + deltaX),
      y: clampUnit(drag.origin.y + deltaY),
    };
    dragPositionRef.current = position;
    setDragPosition(position);
  };

  const cancelActive = () => {
    activePointsRef.current = undefined;
    dragRef.current = undefined;
    dragPositionRef.current = undefined;
    setActivePoints([]);
    setDragPosition(undefined);
  };

  const handleRelease = () => {
    const points = activePointsRef.current;
    const dropped = dragPositionRef.current;
    cancelActive();
    if (!points || points.length === 0) return;

    if (drawing) {
      onCompleteStroke?.(points);
      return;
    }

    if (dropped) {
      onSelectPlacement?.(dropped.placementId);
      onMovePlacement?.(dropped.placementId, dropped.x, dropped.y);
      return;
    }

    const first = points[0];
    const moved = points.some(
      (point) =>
        Math.abs(point.x - first.x) > tapMovementLimit ||
        Math.abs(point.y - first.y) > tapMovementLimit,
    );
    if (!moved) onSelectPlacement?.(findPlacementAt(snapshot, first));
  };

  const orderedPlacements = snapshot.bundledStickerPlacements
    .slice()
    .sort(
      (left, right) =>
        left.zOrder - right.zOrder ||
        left.placementId.localeCompare(right.placementId),
    );
  const activePath = pointsToSvgPath(activePoints, bounds.width, bounds.height);

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      accessible
      onLayout={handleLayout}
      onMoveShouldSetResponder={() => interactive}
      onResponderGrant={handleGrant}
      onResponderMove={handleMove}
      onResponderRelease={handleRelease}
      onResponderTerminate={cancelActive}
      onResponderTerminationRequest={() => !drawing && !dragRef.current}
      onStartShouldSetResponder={() => interactive}
      style={[
        styles.page,
        drawing || (selectedPlacementId && onMovePlacement) ? drawingSurfaceStyle : null,
      ]}
      testID={testID}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          accessible={false}
          resizeMode="cover"
          source={{ uri: photoUri }}
          style={StyleSheet.absoluteFill}
        />
        {hasBounds ? (
          // Positioned explicitly: an unpositioned layer paints under the photo on web.
          <View style={StyleSheet.absoluteFill}>
            <Svg
              accessible={false}
              height="100%"
              viewBox={`0 0 ${bounds.width} ${bounds.height}`}
              width="100%"
            >
              {snapshot.doodleLayer.strokes.map((stroke) => (
                <StrokePath
                  d={pointsToSvgPath(stroke.points, bounds.width, bounds.height)}
                  key={stroke.strokeId}
                />
              ))}
              {activePath ? <StrokePath d={activePath} /> : null}
              {orderedPlacements.map((placement) => (
                <StickerGraphic
                  height={bounds.height}
                  key={placement.placementId}
                  placement={
                    dragPosition?.placementId === placement.placementId
                      ? { ...placement, x: dragPosition.x, y: dragPosition.y }
                      : placement
                  }
                  selected={placement.placementId === selectedPlacementId}
                  width={bounds.width}
                />
              ))}
            </Svg>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function StrokePath({ d }: { d: string }) {
  if (!d) return null;
  return (
    <>
      <Path
        d={d}
        fill="none"
        stroke={outlineColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={outlineWidth}
      />
      <Path
        d={d}
        fill="none"
        stroke={penColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={penWidth}
      />
    </>
  );
}

function StickerParts({ graphicKey }: { graphicKey: BundledStickerGraphicKey }) {
  const parts = stickerGraphics[graphicKey];
  return (
    <>
      {parts.map((part, index) => (
        // Under-layer: a white paper edge for filled art, a dark edge for line art.
        <Path
          d={part.d}
          fill="none"
          key={`edge-${index}`}
          stroke={part.fill === 'none' ? outlineColor : '#FFFFFF'}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={
            part.fill === 'none' ? (part.strokeWidth ?? 0) + 5 : stickerBorderWidth
          }
        />
      ))}
      {parts.map((part, index) => (
        <Path
          d={part.d}
          fill={part.fill}
          key={`art-${index}`}
          stroke={part.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={part.strokeWidth}
        />
      ))}
    </>
  );
}

function StickerGraphic({
  height,
  placement,
  selected,
  width,
}: {
  height: number;
  placement: BundledStickerPlacement;
  selected: boolean;
  width: number;
}) {
  const definition = findBundledStickerDefinition(placement.stickerId);
  if (!definition) return null;
  // Artwork is authored in a 100 unit box.
  const unit = (Math.min(width, height) * stickerSizeRatio) / 100;
  const transform = `translate(${placement.x * width} ${placement.y * height}) rotate(${placement.rotationDegrees}) scale(${placement.scale * unit})`;

  return (
    <G transform={transform}>
      <StickerParts graphicKey={definition.graphicKey} />
      {selected ? (
        <Rect
          fill="none"
          height={130}
          rx={14}
          stroke={penColor}
          strokeDasharray="10 10"
          strokeWidth={3}
          width={130}
          x={-65}
          y={-65}
        />
      ) : null}
    </G>
  );
}

// Small still image of one Sticker, for the picker.
export function StickerPreview({
  graphicKey,
  size = 40,
}: {
  graphicKey: BundledStickerGraphicKey;
  size?: number;
}) {
  return (
    <Svg accessible={false} height={size} viewBox="-60 -60 120 120" width={size}>
      <StickerParts graphicKey={graphicKey} />
    </Svg>
  );
}

type DragPosition = { placementId: string; x: number; y: number };
type DragStart = {
  origin: { x: number; y: number };
  placementId: string;
  start: DoodlePoint;
};

function clampUnit(value: number) {
  return Math.min(1, Math.max(0, value));
}

function findPlacementAt(
  snapshot: PageDecorationSnapshot,
  point: DoodlePoint,
): string | undefined {
  let nearest: { distance: number; placement: BundledStickerPlacement } | undefined;
  for (const placement of snapshot.bundledStickerPlacements) {
    const distance = Math.hypot(placement.x - point.x, placement.y - point.y);
    if (
      distance <= tapSelectRadius * Math.max(1, placement.scale) &&
      (!nearest ||
        distance < nearest.distance ||
        (distance === nearest.distance && placement.zOrder > nearest.placement.zOrder))
    ) {
      nearest = { distance, placement };
    }
  }
  return nearest?.placement.placementId;
}

// Web only: stops the browser from scrolling the page while a stroke is drawn.
const drawingSurfaceStyle = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  page: {
    aspectRatio: 3 / 4,
    backgroundColor: demoColor.hairline,
    borderRadius: ui.radius.photo,
    overflow: 'hidden',
    width: '100%',
  },
});
