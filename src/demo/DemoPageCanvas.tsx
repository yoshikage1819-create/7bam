import { useCallback, useRef, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { normalizePagePoint, type DoodlePoint } from '../doodle/strokeSchema';
import { pointsToSvgPath } from '../doodle/svgPath';
import {
  findBundledStickerDefinition,
  type BundledStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { demoColor } from './demoUi';

type DemoPageCanvasProps = {
  accessibilityLabel: string;
  drawing?: boolean;
  onCompleteStroke?: (points: readonly DoodlePoint[]) => void;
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
const stickerSizeRatio = 0.18;
const tapSelectRadius = 0.14;
const tapMovementLimit = 0.02;

export function DemoPageCanvas({
  accessibilityLabel,
  drawing = false,
  onCompleteStroke,
  onSelectPlacement,
  photoUri,
  selectedPlacementId,
  snapshot,
  testID,
}: DemoPageCanvasProps) {
  const [bounds, setBounds] = useState({ height: 0, width: 0 });
  const [activePoints, setActivePoints] = useState<readonly DoodlePoint[]>([]);
  const activePointsRef = useRef<readonly DoodlePoint[] | undefined>(undefined);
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
    if (drawing) setActivePoints(point ? [point] : []);
  };

  const handleMove = (event: GestureResponderEvent) => {
    const points = activePointsRef.current;
    if (!points) return;
    const point = pointFromEvent(event, points.length);
    if (!point) return;
    const next = [...points, point];
    activePointsRef.current = next;
    if (drawing) setActivePoints(next);
  };

  const cancelActive = () => {
    activePointsRef.current = undefined;
    setActivePoints([]);
  };

  const handleRelease = () => {
    const points = activePointsRef.current;
    cancelActive();
    if (!points || points.length === 0) return;

    if (drawing) {
      onCompleteStroke?.(points);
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
      onResponderTerminationRequest={() => !drawing}
      onStartShouldSetResponder={() => interactive}
      style={[styles.page, drawing ? drawingSurfaceStyle : null]}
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
                  placement={placement}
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
  const size = Math.min(width, height) * stickerSizeRatio;
  const transform = `translate(${placement.x * width} ${placement.y * height}) rotate(${placement.rotationDegrees}) scale(${placement.scale})`;
  const shape = (stroke: string, strokeWidth: number) =>
    definition.graphicKey === 'circle-v1' ? (
      <Circle
        cx={0}
        cy={0}
        fill="none"
        r={size / 2}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    ) : (
      <Rect
        fill="none"
        height={size}
        stroke={stroke}
        strokeWidth={strokeWidth}
        width={size}
        x={-size / 2}
        y={-size / 2}
      />
    );

  return (
    <G transform={transform}>
      {shape(outlineColor, outlineWidth)}
      {shape(penColor, penWidth)}
      {selected ? (
        <Rect
          fill="none"
          height={size * 1.5}
          stroke={penColor}
          strokeDasharray="6 6"
          strokeWidth={2}
          width={size * 1.5}
          x={(-size * 1.5) / 2}
          y={(-size * 1.5) / 2}
        />
      ) : null}
    </G>
  );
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
    borderRadius: 6,
    overflow: 'hidden',
    width: '100%',
  },
});
