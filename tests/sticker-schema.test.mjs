import assert from 'node:assert/strict';
import test from 'node:test';

import {
  bundledStickerCatalog,
  createLocalBundledStickerPlacementId,
  createPageDecorationSnapshot,
  normalizeBundledStickerZOrder,
  validateBundledStickerCatalog,
  validateBundledStickerPlacement,
  validatePageDecorationSnapshot,
} from '../src/stickers/stickerSchema.ts';
import {
  createLocalDoodleHistoryState,
  localDoodleEditableAccess,
  localDoodleHistoryLimit,
  reduceLocalDoodleHistory,
} from '../src/mocks/doodleHistory.ts';

const stickerId = bundledStickerCatalog[0].stickerId;
const placement = (id, changes = {}) => ({
  placementId: createLocalBundledStickerPlacementId('page', id) ?? '',
  rotationDegrees: 0,
  scale: 1,
  stickerId,
  x: 0.5,
  y: 0.5,
  zOrder: 0,
  ...changes,
});
const reduce = (state, action) => reduceLocalDoodleHistory(state, action);
const place = (state, id = 0) => reduce(state, { placement: placement(id), type: 'place-bundled-sticker' });

test('provisional bundled Sticker catalog is immutable, unique, and contains no source, author, credit, URL, SVG, or executable fields', () => {
  assert.equal(validateBundledStickerCatalog(bundledStickerCatalog), true);
  assert.ok(Object.isFrozen(bundledStickerCatalog));
  for (const definition of bundledStickerCatalog) {
    assert.ok(Object.isFrozen(definition));
    assert.deepEqual(Object.keys(definition).sort(), ['graphicKey', 'label', 'sourceKind', 'stickerId']);
    assert.doesNotMatch(JSON.stringify(definition), /author|creator|credit|reuse|url|svg|html|code/i);
  }
});

test('Sticker placement schema rejects non-finite, out-of-range, unknown, duplicate, and extra source data', () => {
  const valid = placement(0);
  assert.equal(validateBundledStickerPlacement(valid), true);
  for (const invalid of [
    placement(1, { x: Number.NaN }),
    placement(2, { y: Infinity }),
    placement(3, { x: 1.01 }),
    placement(4, { scale: 0 }),
    placement(5, { rotationDegrees: 360 }),
    placement(6, { zOrder: -1 }),
    placement(7, { stickerId: 'unknown' }),
    { ...placement(8), author: 'invented' },
    { ...placement(9), svg: '<path />' },
    { ...placement(10), remoteUrl: 'https://example.invalid' },
  ]) assert.equal(validateBundledStickerPlacement(invalid), false);
  assert.equal(validatePageDecorationSnapshot(createPageDecorationSnapshot({ bundledStickerPlacements: [valid, valid] })), false);
  const normalized = createPageDecorationSnapshot({
    bundledStickerPlacements: [placement(12, { zOrder: 4 }), placement(11, { zOrder: 4 })],
  });
  assert.deepEqual(normalized?.bundledStickerPlacements.map((item) => item.zOrder), [0, 1]);
});

test('Sticker operations are one unified history action each, reject no-ops, and preserve deterministic z-order', () => {
  let state = place(createLocalDoodleHistoryState(), 0);
  const original = state.present.bundledStickerPlacements[0];
  state = reduce(state, { direction: 'up', placementId: original.placementId, type: 'move-bundled-sticker' });
  state = reduce(state, { direction: 'larger', placementId: original.placementId, type: 'scale-bundled-sticker' });
  state = reduce(state, { direction: 'right', placementId: original.placementId, type: 'rotate-bundled-sticker' });
  assert.equal(state.past.length, 4);
  assert.equal(state.present.bundledStickerPlacements[0].y, 0.45);
  assert.equal(state.present.bundledStickerPlacements[0].scale, 1.1);
  assert.equal(state.present.bundledStickerPlacements[0].rotationDegrees, 15);
  const noPlacement = reduce(state, { direction: 'backward', placementId: original.placementId, type: 'move-bundled-sticker-z-order' });
  assert.equal(noPlacement, state);

  const withSecond = place(state, 1);
  const movedOrder = reduce(withSecond, { direction: 'forward', placementId: original.placementId, type: 'move-bundled-sticker-z-order' });
  assert.deepEqual(movedOrder.present.bundledStickerPlacements.map((item) => item.zOrder).sort(), [0, 1]);
  assert.equal(movedOrder.past.length, withSecond.past.length + 1);
  const removed = reduce(movedOrder, { placementId: original.placementId, type: 'remove-bundled-sticker' });
  const restored = reduce(removed, { type: 'undo' });
  const removedAgain = reduce(restored, { type: 'redo' });
  assert.equal(removed.present.bundledStickerPlacements.length, 1);
  assert.equal(restored.present.bundledStickerPlacements.length, 2);
  assert.equal(removedAgain.present.bundledStickerPlacements.length, 1);
  assert.equal(normalizeBundledStickerZOrder(restored.present.bundledStickerPlacements)?.[0].zOrder, 0);
});

test('each Sticker placement operation has Undo and Redo, while Page bounds and scale safety no-ops add no history', () => {
  const initial = place(createLocalDoodleHistoryState(), 30);
  const id = initial.present.bundledStickerPlacements[0].placementId;
  const move = reduce(initial, { direction: 'left', placementId: id, type: 'move-bundled-sticker' });
  assert.equal(reduce(reduce(move, { type: 'undo' }), { type: 'redo' }).present.bundledStickerPlacements[0].x, 0.45);
  const scale = reduce(move, { direction: 'larger', placementId: id, type: 'scale-bundled-sticker' });
  assert.equal(reduce(reduce(scale, { type: 'undo' }), { type: 'redo' }).present.bundledStickerPlacements[0].scale, 1.1);
  const rotate = reduce(scale, { direction: 'left', placementId: id, type: 'rotate-bundled-sticker' });
  assert.equal(reduce(reduce(rotate, { type: 'undo' }), { type: 'redo' }).present.bundledStickerPlacements[0].rotationDegrees, 345);
  const second = place(rotate, 31);
  const ordered = reduce(second, { direction: 'forward', placementId: id, type: 'move-bundled-sticker-z-order' });
  assert.equal(reduce(reduce(ordered, { type: 'undo' }), { type: 'redo' }).present.bundledStickerPlacements.find((item) => item.placementId === id)?.zOrder, 1);
  const removed = reduce(ordered, { placementId: id, type: 'remove-bundled-sticker' });
  assert.equal(reduce(reduce(removed, { type: 'undo' }), { type: 'redo' }).present.bundledStickerPlacements.some((item) => item.placementId === id), false);

  const edge = reduce(createLocalDoodleHistoryState(), { placement: placement(32, { x: 0, y: 0 }), type: 'place-bundled-sticker' });
  const edgeId = edge.present.bundledStickerPlacements[0].placementId;
  assert.equal(reduce(edge, { direction: 'up', placementId: edgeId, type: 'move-bundled-sticker' }), edge);
  let largest = edge;
  for (let index = 0; index < 10; index += 1) largest = reduce(largest, { direction: 'larger', placementId: edgeId, type: 'scale-bundled-sticker' });
  assert.equal(largest.present.bundledStickerPlacements[0].scale, 2);
  assert.equal(reduce(largest, { direction: 'larger', placementId: edgeId, type: 'scale-bundled-sticker' }), largest);
});

test('Sticker and Doodle share one 20-operation history, clear keeps Stickers, and all unavailable access states reject Sticker mutation', async () => {
  const { createPageDoodleLayer } = await import('../src/doodle/strokeSchema.ts');
  const stroke = { createdOrder: 0, points: [{ order: 0, x: 0.2, y: 0.2 }], strokeId: 'local-doodle-stroke-sticker-test' };
  let state = reduce(reduce(createLocalDoodleHistoryState(), { type: 'start-drawing' }), { stroke, type: 'complete-stroke' });
  state = reduce(state, { type: 'finish-drawing' });
  state = place(state, 0);
  assert.equal(state.past.length, 2);
  assert.equal(reduce(state, { type: 'undo' }).present.doodleLayer.strokes.length, 1);
  assert.equal(reduce(reduce(state, { type: 'undo' }), { type: 'undo' }).present.doodleLayer.strokes.length, 0);
  const cleared = reduce(state, { type: 'clear' });
  assert.equal(cleared.present.bundledStickerPlacements.length, 1);

  let limitState = createLocalDoodleHistoryState();
  for (let index = 0; index <= localDoodleHistoryLimit; index += 1) limitState = place(limitState, index + 10);
  assert.equal(limitState.past.length, localDoodleHistoryLimit);
  const drawing = reduce(createLocalDoodleHistoryState(), { type: 'start-drawing' });
  assert.equal(place(drawing, 99), drawing);
  for (const access of [
    { ...localDoodleEditableAccess, lockStatus: 'other' },
    { ...localDoodleEditableAccess, lockStatus: 'unknown' },
    { ...localDoodleEditableAccess, leaseStatus: 'unavailable' },
    { ...localDoodleEditableAccess, zineStatus: 'completed' },
    { ...localDoodleEditableAccess, screenStatus: 'loading' },
  ]) {
    const unavailable = createLocalDoodleHistoryState({ access });
    assert.equal(place(unavailable, 100), unavailable);
  }
  assert.ok(createPageDoodleLayer([stroke]));
});

test('a Sticker drag or pinch commits one clamped transform as a single Undo step', () => {
  const placed = place(createLocalDoodleHistoryState({ access: localDoodleEditableAccess }));
  const placementId = placed.present.bundledStickerPlacements[0].placementId;
  const set = (state, changes) => reduce(state, {
    placementId, rotationDegrees: 0, scale: 1, type: 'set-bundled-sticker-transform', x: 0.5, y: 0.5, ...changes,
  });
  const moved = set(placed, { rotationDegrees: -30, scale: 9, x: 0.2, y: 1.4 });
  const result = moved.present.bundledStickerPlacements[0];
  assert.equal(result.x, 0.2);
  assert.equal(result.y, 1);
  assert.equal(result.scale, 2);
  assert.equal(result.rotationDegrees, 330);
  assert.equal(moved.past.length, placed.past.length + 1);
  assert.equal(validatePageDecorationSnapshot(moved.present), true);
  assert.equal(set(moved, { rotationDegrees: 330, scale: 2, x: 0.2, y: 1 }), moved);
  assert.equal(set(moved, { x: Number.NaN }), moved);
  assert.equal(set(moved, { scale: Infinity }), moved);
  assert.equal(reduce(moved, { placementId: 'missing', rotationDegrees: 0, scale: 1, type: 'set-bundled-sticker-transform', x: 0, y: 0 }), moved);
  assert.equal(set(moved, { scale: 0.01 }).present.bundledStickerPlacements[0].scale, 0.25);
  const undone = reduce(moved, { type: 'undo' });
  assert.equal(undone.present.bundledStickerPlacements[0].x, 0.5);
});

test('smoothed stroke paths keep both end points and fall back for short strokes', async () => {
  const { pointsToSmoothSvgPath, pointsToSvgPath } = await import('../src/doodle/svgPath.ts');
  const point = (x, y, order) => ({ order, x, y });
  const two = [point(0, 0, 0), point(1, 1, 1)];
  assert.equal(pointsToSmoothSvgPath(two, 100, 200), pointsToSvgPath(two, 100, 200));
  const three = [point(0, 0, 0), point(0.5, 0.5, 1), point(1, 0, 2)];
  assert.equal(pointsToSmoothSvgPath(three, 100, 200), 'M 0 0 Q 50 100 75 50 L 100 0');
  assert.equal(pointsToSmoothSvgPath(three, 0, 200), '');
  assert.equal(pointsToSmoothSvgPath([point(0, 0, 0), point(2, 0, 1), point(1, 0, 2)], 100, 200), '');
});

test('every bundled Sticker has fixed artwork and a display name', async () => {
  const { stickerDisplayNames, stickerGraphics } = await import('../src/stickers/stickerGraphics.ts');
  for (const definition of bundledStickerCatalog) {
    const parts = stickerGraphics[definition.graphicKey];
    // Handwritten words are typeset and animated Stickers are pictures, not paths.
    const drawn = definition.graphicKey !== 'hand-text-v1' && !definition.graphicKey.startsWith('anim-');
    assert.ok(Array.isArray(parts) && (parts.length > 0) === drawn);
    for (const part of parts) {
      assert.match(part.d, /^M[-\d. MLHVCQaAZz]+$/);
      assert.equal(typeof part.fill, 'string');
    }
    assert.ok(stickerDisplayNames[definition.graphicKey].length > 0);
  }
  assert.equal(Object.keys(stickerGraphics).length, bundledStickerCatalog.length);
});

test('a finished stroke is compacted without losing its ends or its validity', async () => {
  const { compactStrokePoints } = await import('../src/doodle/compactStroke.ts');
  const { validateDoodlePoints } = await import('../src/doodle/strokeSchema.ts');
  const raw = Array.from({ length: 200 }, (_, order) => ({
    order,
    x: 0.1 + order * 0.0005123456789,
    y: 0.2 + Math.sin(order / 10) * 0.00030001,
  }));
  const compact = compactStrokePoints(raw);
  assert.ok(compact.length < raw.length / 4);
  assert.ok(compact.length >= 2);
  assert.equal(validateDoodlePoints(compact), true);
  assert.deepEqual(compact.map((point) => point.order), compact.map((_, index) => index));
  assert.equal(compact[0].x, 0.1);
  assert.equal(compact[compact.length - 1].x, Math.round(raw[199].x * 10000) / 10000);
  assert.ok(compact.every((point) => String(point.x).length <= 6 && String(point.y).length <= 6));
  assert.deepEqual(compactStrokePoints([{ order: 0, x: 0.123456, y: 0.5 }]), [{ order: 0, x: 0.1235, y: 0.5 }]);
  assert.deepEqual(compactStrokePoints([]), []);
});
