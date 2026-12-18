import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type ImageStyle,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, G, Image as SvgImage, Path, Rect, Text as SvgText } from 'react-native-svg';

import { compactStrokePoints } from '../doodle/compactStroke';
import { eraserRadius, strokesHitByEraser } from '../doodle/eraser';
import { normalizePagePoint, type DoodlePoint, type InkColor } from '../doodle/strokeSchema';
import {
  designColors,
  designFontFamily,
  designFontWeight,
  measureDesignText,
  monoCssFilter,
  type PageDesignText,
} from '../stickers/pageDesign';
import { inkColorValues, resolveStickerParts, stickerImageUrl } from '../stickers/stickerGraphics';
import { wordsMarkPath, wordsMarkViewBox } from '../stickers/wordsMark';
import { handFontFamily, measureHandText } from '../stickers/handText';
import {
  findBundledStickerDefinition,
  normalizeRotationDegrees,
  provisionalStickerPlacement,
  type BundledStickerGraphicKey,
  type BundledStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { ui } from '../ui/kit';
import { demoColor } from './demoUi';
import { pagePen, pageStyle, penPath, strokePen, type PagePen } from './pageImage';

type DemoPageCanvasProps = {
  accessibilityLabel: string;
  drawing?: boolean;
  // The ink of the line being drawn; left out, the Page's own ink.
  drawingInk?: InkColor;
  // The pen chosen in the dock; wins over drawingInk.
  drawingPen?: PagePen;
  // With the pen on, the finger erases whole lines instead of drawing.
  erasing?: boolean;
  onEraseStrokes?: (strokeIds: readonly string[]) => void;
  onCompleteStroke?: (points: readonly DoodlePoint[]) => void;
  // Called once when a Sticker drag or two-finger pinch ends.
  onChangePlacement?: (placementId: string, transform: PlacementTransform) => void;
  onSelectPlacement?: (placementId: string | undefined) => void;
  photoUri: string;
  selectedPlacementId?: string;
  snapshot: PageDecorationSnapshot;
  testID: string;
  // Other people's layers, drawn under this one and never touched here.
  underlays?: readonly PageDecorationSnapshot[];
};

// The fixed pen and stickers are drawn light-on-dark-outline so they stay
// readable on any photo without offering a color choice.
const { outlineBorder, outlineColor, penColor, stickerSizeRatio } = pageStyle;
const drawWidth = pageStyle.referenceWidth;
const drawHeight = pageStyle.referenceWidth / pageStyle.aspectRatio;
const tapSelectRadius = 0.14;
const tapMovementLimit = 0.02;

export function DemoPageCanvas({
  accessibilityLabel,
  drawing = false,
  drawingInk,
  drawingPen,
  erasing = false,
  onEraseStrokes,
  onCompleteStroke,
  onChangePlacement,
  onSelectPlacement,
  photoUri,
  selectedPlacementId,
  snapshot,
  testID,
  underlays,
}: DemoPageCanvasProps) {
  const [bounds, setBounds] = useState({ height: 0, width: 0 });
  const [activePoints, setActivePoints] = useState<readonly DoodlePoint[]>([]);
  // Lines the eraser has passed over in this gesture, hidden until it ends.
  const [erasedIds, setErasedIds] = useState<ReadonlySet<string>>(() => new Set());
  const erasedRef = useRef<Set<string>>(new Set());
  const activePointsRef = useRef<readonly DoodlePoint[] | undefined>(undefined);
  const [preview, setPreview] = useState<PlacementPreview | undefined>();
  const dragRef = useRef<DragStart | undefined>(undefined);
  const pinchRef = useRef<PinchStart | undefined>(undefined);
  // Mirrors preview so a release right after a move still sees it.
  const previewRef = useRef<PlacementPreview | undefined>(undefined);
  const pageRef = useRef<View>(null);
  const interactive = drawing || Boolean(onSelectPlacement);

  // Layout normally arrives through onLayout. If a touch comes first (web can
  // deliver layout late), the element is measured directly.
  const currentBounds = () => {
    if (bounds.width > 0 && bounds.height > 0) return bounds;
    const element = pageRef.current as unknown as {
      getBoundingClientRect?: () => { height: number; width: number };
    } | null;
    const rect = element?.getBoundingClientRect?.();
    return rect && rect.width > 0 && rect.height > 0
      ? { height: rect.height, width: rect.width }
      : bounds;
  };

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setBounds({
      height: Number.isFinite(height) && height > 0 ? height : 0,
      width: Number.isFinite(width) && width > 0 ? width : 0,
    });
  }, []);

  const pointFromEvent = (event: GestureResponderEvent, order: number) => {
    const { height, width } = currentBounds();
    return normalizePagePoint({
      height,
      locationX: event.nativeEvent.locationX,
      locationY: event.nativeEvent.locationY,
      order,
      width,
    });
  };

  const handleGrant = (event: GestureResponderEvent) => {
    const point = pointFromEvent(event, 0);
    activePointsRef.current = point ? [point] : undefined;
    if (drawing) {
      setActivePoints(point ? [point] : []);
      if (erasing && point) eraseAlong(undefined, point);
      return;
    }
    // A touch that starts on a Sticker drags it; anywhere else stays a tap.
    const placementId = point && onChangePlacement ? findPlacementAt(snapshot, point) : undefined;
    const placement = findPlacement(placementId);
    pinchRef.current = undefined;
    dragRef.current =
      point && placement
        ? { origin: { x: placement.x, y: placement.y }, placementId: placement.placementId, start: point }
        : undefined;
  };

  // Marks the lines under the eraser between two points of the gesture.
  const eraseAlong = (from: DoodlePoint | undefined, to: DoodlePoint) => {
    const hits = strokesHitByEraser(
      snapshot.doodleLayer.strokes.filter(({ strokeId }) => !erasedRef.current.has(strokeId)),
      from,
      to,
      (stroke) => strokePen(stroke, snapshot.design?.ink).width * 0.8,
    );
    if (hits.length === 0) return;
    hits.forEach((id) => erasedRef.current.add(id));
    setErasedIds(new Set(erasedRef.current));
  };

  const findPlacement = (placementId: string | undefined) =>
    snapshot.bundledStickerPlacements.find(
      (candidate) => candidate.placementId === placementId,
    );

  const showPreview = (next: PlacementPreview) => {
    previewRef.current = next;
    setPreview(next);
  };

  // Two fingers resize and turn the Sticker being dragged, or the selected one.
  const handlePinch = (touches: readonly TouchPoint[]) => {
    const target = findPlacement(
      pinchRef.current?.placementId ?? dragRef.current?.placementId ?? selectedPlacementId,
    );
    if (!target || !onChangePlacement) return;
    const deltaX = touches[1].pageX - touches[0].pageX;
    const deltaY = touches[1].pageY - touches[0].pageY;
    const distance = Math.hypot(deltaX, deltaY);
    const angle = (Math.atan2(deltaY, deltaX) * 180) / Math.PI;
    if (!Number.isFinite(distance) || distance <= 0) return;
    const current = previewRef.current;
    const pinch =
      pinchRef.current ??
      (pinchRef.current = {
        angle,
        distance,
        placementId: target.placementId,
        rotationDegrees: target.rotationDegrees,
        scale: target.scale,
      });
    showPreview({
      placementId: target.placementId,
      rotationDegrees: normalizeRotationDegrees(pinch.rotationDegrees + angle - pinch.angle) ?? 0,
      scale: Math.min(
        provisionalStickerPlacement.maxScale,
        Math.max(provisionalStickerPlacement.minScale, (pinch.scale * distance) / pinch.distance),
      ),
      x: current?.x ?? target.x,
      y: current?.y ?? target.y,
    });
  };

  const handleMove = (event: GestureResponderEvent) => {
    const points = activePointsRef.current;
    if (!points) return;
    if (!drawing) {
      const touches = event.nativeEvent.touches;
      if (touches && touches.length >= 2) {
        handlePinch(touches);
        return;
      }
      // After a pinch the remaining finger no longer matches the drag start.
      if (pinchRef.current) return;
    }
    const point = pointFromEvent(event, points.length);
    if (!point) return;
    const next = [...points, point];
    activePointsRef.current = next;
    if (drawing) {
      if (erasing) eraseAlong(points[points.length - 1], point);
      setActivePoints(next);
      return;
    }
    const drag = dragRef.current;
    const target = findPlacement(drag?.placementId);
    if (!drag || !target) return;
    const deltaX = point.x - drag.start.x;
    const deltaY = point.y - drag.start.y;
    if (
      !previewRef.current &&
      Math.abs(deltaX) <= tapMovementLimit &&
      Math.abs(deltaY) <= tapMovementLimit
    ) {
      return;
    }
    showPreview({
      placementId: drag.placementId,
      rotationDegrees: target.rotationDegrees,
      scale: target.scale,
      x: clampUnit(drag.origin.x + deltaX),
      y: clampUnit(drag.origin.y + deltaY),
    });
  };

  const cancelActive = () => {
    activePointsRef.current = undefined;
    erasedRef.current = new Set();
    setErasedIds(new Set());
    dragRef.current = undefined;
    pinchRef.current = undefined;
    previewRef.current = undefined;
    setActivePoints([]);
    setPreview(undefined);
  };

  const handleRelease = () => {
    const points = activePointsRef.current;
    const dropped = previewRef.current;
    const erased = [...erasedRef.current];
    cancelActive();
    if (!points || points.length === 0) return;

    if (drawing && erasing) {
      if (erased.length > 0) onEraseStrokes?.(erased);
      return;
    }

    if (drawing) {
      onCompleteStroke?.(compactStrokePoints(points));
      return;
    }

    if (dropped) {
      const { placementId, ...transform } = dropped;
      onSelectPlacement?.(placementId);
      onChangePlacement?.(placementId, transform);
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
  // Saved lines only change when a line is added or removed, not on every move.
  const savedPaths = useMemo(
    () =>
      snapshot.doodleLayer.strokes.map((stroke) => {
        const pen = strokePen(stroke, snapshot.design?.ink);
        return { d: penPath(stroke.points, drawWidth, drawHeight, pen), pen, strokeId: stroke.strokeId };
      }),
    [snapshot.doodleLayer.strokes, snapshot.design?.ink],
  );
  const design = snapshot.design;
  const activePen = drawingPen ?? pagePen(drawingInk ?? design?.ink);
  const activePath =
    drawing && !erasing ? penPath(activePoints, drawWidth, drawHeight, activePen, false) : '';
  const eraserAt = drawing && erasing ? activePoints[activePoints.length - 1] : undefined;
  // With a design the photo sits in its frame on the paper; without one it
  // fills the Page as before.
  const photoStyle: ImageStyle = design
    ? ({
        height: `${design.frame.height * 100}%`,
        left: `${design.frame.x * 100}%`,
        position: 'absolute',
        top: `${design.frame.y * 100}%`,
        width: `${design.frame.width * 100}%`,
        ...(design.tone === 'mono' ? { filter: monoCssFilter } : null),
      } as ImageStyle)
    : { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 };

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
      onResponderTerminationRequest={() => !drawing && !dragRef.current && !pinchRef.current}
      onStartShouldSetResponder={() => interactive}
      ref={pageRef}
      style={[
        styles.page,
        drawing || (selectedPlacementId && onChangePlacement) ? drawingSurfaceStyle : null,
      ]}
      testID={testID}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          design ? { backgroundColor: designColors[design.paper] } : null,
        ]}
      >
        <Image accessible={false} resizeMode="cover" source={{ uri: photoUri }} style={photoStyle} />
        {/* Positioned explicitly: an unpositioned layer paints under the photo on web. */}
        <View style={StyleSheet.absoluteFill}>
          {/* Drawn in fixed Page units, so lines and Stickers keep the same
              proportions at every size and need no measured layout. */}
          <Svg
            accessible={false}
            height="100%"
            preserveAspectRatio="none"
            viewBox={`0 0 ${drawWidth} ${drawHeight}`}
            width="100%"
          >
            {design?.texts.map((text, index) => (
              <DesignTextLine key={`${index}:${text.text}`} text={text} />
            ))}
            {underlays?.map((layer, index) => <LayerArt key={index} layer={layer} />)}
            {savedPaths.map((saved) =>
              erasedIds.has(saved.strokeId) ? null : (
                <StrokePath d={saved.d} key={saved.strokeId} pen={saved.pen} />
              ),
            )}
            {activePath ? <StrokePath d={activePath} pen={activePen} /> : null}
            {eraserAt ? (
              <Circle
                cx={eraserAt.x * drawWidth}
                cy={eraserAt.y * drawHeight}
                fill="rgba(255, 255, 255, 0.35)"
                r={eraserRadius}
                stroke={outlineColor}
                strokeWidth={2}
              />
            ) : null}
            {orderedPlacements.map((placement) => (
              <StickerGraphic
                height={drawHeight}
                key={placement.placementId}
                placement={
                  preview?.placementId === placement.placementId
                    ? { ...placement, ...preview }
                    : placement
                }
                selected={placement.placementId === selectedPlacementId}
                width={drawWidth}
              />
            ))}
          </Svg>
        </View>
      </View>
    </View>
  );
}

// One finished layer: its lines, then its Stickers, nothing selectable.
function LayerArt({ layer }: { layer: PageDecorationSnapshot }) {
  const paths = useMemo(
    () =>
      layer.doodleLayer.strokes.map((stroke) => {
        const pen = strokePen(stroke, undefined);
        return { d: penPath(stroke.points, drawWidth, drawHeight, pen), pen, strokeId: stroke.strokeId };
      }),
    [layer.doodleLayer.strokes],
  );
  const placements = layer.bundledStickerPlacements
    .slice()
    .sort(
      (left, right) =>
        left.zOrder - right.zOrder || left.placementId.localeCompare(right.placementId),
    );
  return (
    <G>
      {paths.map((saved) => (
        <StrokePath d={saved.d} key={saved.strokeId} pen={saved.pen} />
      ))}
      {placements.map((placement) => (
        <StickerGraphic
          height={drawHeight}
          key={placement.placementId}
          placement={placement}
          selected={false}
          width={drawWidth}
        />
      ))}
    </G>
  );
}

// Everyone's layers over a photo that is drawn elsewhere, oldest at the
// bottom. It fills its parent, which must have the Page's 3:4 shape.
export function LayersOverlay({
  layers,
  testID,
}: {
  layers: readonly PageDecorationSnapshot[];
  testID?: string;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID={testID}>
      <Svg
        accessible={false}
        height="100%"
        preserveAspectRatio="none"
        viewBox={`0 0 ${drawWidth} ${drawHeight}`}
        width="100%"
      >
        {layers.map((layer, index) => (
          <LayerArt key={index} layer={layer} />
        ))}
      </Svg>
    </View>
  );
}

// One line of the design's type, drawn to its measured width so that every
// phone sets it the same way.
function DesignTextLine({ text }: { text: PageDesignText }) {
  const box = measureDesignText(text, drawWidth);
  return (
    <G
      transform={`translate(${text.x * drawWidth} ${text.y * drawHeight}) rotate(${text.rotation})`}
    >
      {box.band && text.band !== 'none' ? (
        <Rect
          fill={designColors[text.band]}
          height={box.band.height}
          width={box.band.width}
          x={box.band.x}
          y={box.band.y}
        />
      ) : null}
      <SvgText
        fill={designColors[text.color]}
        fontFamily={designFontFamily}
        fontSize={box.fontSize}
        fontWeight={designFontWeight}
        lengthAdjust="spacingAndGlyphs"
        textLength={box.width}
        x={box.left}
        y={box.baselineOffset}
      >
        {text.text}
      </SvgText>
    </G>
  );
}

function StrokePath({ d, pen }: { d: string; pen: PagePen }) {
  if (!d) return null;
  return (
    <>
      {/* Each line is a filled shape; a white one gets a dark edge behind it. */}
      {pen.outline ? (
        <Path
          d={d}
          fill={outlineColor}
          stroke={outlineColor}
          strokeLinejoin="round"
          strokeWidth={outlineBorder}
        />
      ) : null}
      <Path d={d} fill={pen.color} />
    </>
  );
}

function StickerParts({
  graphicKey,
  ink,
  still,
}: {
  graphicKey: BundledStickerGraphicKey;
  ink?: InkColor;
  still?: boolean;
}) {
  const image = stickerImageUrl(graphicKey, still);
  if (image) {
    // An animated picture fills the 100 unit box.
    return <SvgImage height={100} href={image} width={100} x={-50} y={-50} />;
  }
  return (
    <>
      {resolveStickerParts(graphicKey, ink).map((part, index) => (
        <Path
          d={part.d}
          fill={part.fill}
          fillRule={part.fillRule}
          key={index}
          opacity={part.opacity}
          stroke={part.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={part.strokeWidth}
        />
      ))}
    </>
  );
}

// Handwritten words, centred on the placement point in output units.
function HandWords({ ink = 'black', text }: { ink?: InkColor; text: string }) {
  const box = measureHandText(text, 1, drawWidth);
  return (
    <>
      {ink === 'white' ? (
        <SvgText
          fill="none"
          fontFamily={handFontFamily}
          fontSize={box.fontSize}
          stroke={outlineColor}
          strokeLinejoin="round"
          strokeWidth={box.fontSize * 0.14}
          textAnchor="middle"
          x={0}
          y={box.baselineOffset}
        >
          {text}
        </SvgText>
      ) : null}
      <SvgText
        fill={inkColorValues[ink]}
        fontFamily={handFontFamily}
        fontSize={box.fontSize}
        textAnchor="middle"
        x={0}
        y={box.baselineOffset}
      >
        {text}
      </SvgText>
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
  if (placement.text !== undefined) {
    // Words are measured in output units, so only the placement scale applies.
    const box = measureHandText(placement.text, 1, width);
    return (
      <G
        transform={`translate(${placement.x * width} ${placement.y * height}) rotate(${placement.rotationDegrees}) scale(${placement.scale})`}
      >
        <HandWords ink={placement.ink} text={placement.text} />
        {selected ? (
          <Rect
            fill="none"
            height={box.height + 16}
            rx={10}
            stroke={penColor}
            strokeDasharray="8 8"
            strokeWidth={3 / placement.scale}
            width={box.width + 20}
            x={-(box.width + 20) / 2}
            y={-(box.height + 16) / 2}
          />
        ) : null}
      </G>
    );
  }
  // Artwork is authored in a 100 unit box.
  const unit = (Math.min(width, height) * stickerSizeRatio) / 100;
  const transform = `translate(${placement.x * width} ${placement.y * height}) rotate(${placement.rotationDegrees}) scale(${placement.scale * unit})`;

  return (
    <G transform={transform}>
      <StickerParts graphicKey={definition.graphicKey} ink={placement.ink} />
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
  ink,
  size = 40,
}: {
  graphicKey: BundledStickerGraphicKey;
  ink?: InkColor;
  // Pixels, or '100%' to fill the box it is in.
  size?: number | '100%';
}) {
  return (
    <Svg accessible={false} height={size} viewBox="-60 -60 120 120" width={size}>
      <StickerParts graphicKey={graphicKey} ink={ink} still />
    </Svg>
  );
}

// The word 文字 drawn as a path, for the tray tile (no font download).
export function WordsMark({ color }: { color: string }) {
  return (
    <Svg accessible={false} height={20} viewBox={wordsMarkViewBox} width={40}>
      <Path d={wordsMarkPath} fill={color} />
    </Svg>
  );
}

export type PlacementTransform = {
  rotationDegrees: number;
  scale: number;
  x: number;
  y: number;
};
type PlacementPreview = PlacementTransform & { placementId: string };
type PinchStart = {
  angle: number;
  distance: number;
  placementId: string;
  rotationDegrees: number;
  scale: number;
};
type TouchPoint = { pageX: number; pageY: number };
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
    // Words reach as far as half their width; a line of them is wide and low.
    const reach =
      placement.text !== undefined
        ? Math.max(tapSelectRadius, measureHandText(placement.text, placement.scale, 1).width / 2 + 0.03)
        : tapSelectRadius * Math.max(1, placement.scale);
    const withinWords =
      placement.text === undefined ||
      Math.abs(placement.y - point.y) <= Math.max(0.06, 0.075 * placement.scale * 0.75);
    if (
      distance <= reach &&
      withinWords &&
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
    aspectRatio: pageStyle.aspectRatio,
    backgroundColor: demoColor.hairline,
    borderRadius: ui.radius.photo,
    overflow: 'hidden',
    width: '100%',
  },
});
