import assert from 'node:assert/strict';
import test from 'node:test';

import { outlineToSvgPath, penColorValues, penSizeWidths, strokeOutlinePath } from '../src/doodle/brush.ts';
import { strokesHitByEraser } from '../src/doodle/eraser.ts';
import { createPageDoodleLayer, penColors, penSizes, validateDoodleStroke } from '../src/doodle/strokeSchema.ts';
import { buildPageImagePlan, choicePen, pagePen, strokePen } from '../src/demo/pageImage.ts';
import {
  createLocalDoodleHistoryState,
  reduceLocalDoodleHistory,
} from '../src/mocks/doodleHistory.ts';
import { createPageDecorationSnapshot } from '../src/stickers/stickerSchema.ts';

const line = (id, points, extra = {}) => ({
  createdOrder: 0,
  points: points.map(([x, y], order) => ({ order, x, y })),
  strokeId: `local-doodle-stroke-${id}`,
  ...extra,
});

test('every pen colour and size has a value and validates on a line', () => {
  for (const color of penColors) {
    assert.match(penColorValues[color], /^#[0-9A-F]{6}$/);
    assert.equal(validateDoodleStroke(line('a', [[0.1, 0.1]], { color })), true);
  }
  for (const size of penSizes) {
    assert.ok(penSizeWidths[size] > 0);
    assert.equal(validateDoodleStroke(line('a', [[0.1, 0.1]], { size })), true);
  }
  assert.equal(validateDoodleStroke(line('a', [[0.1, 0.1]], { size: 'huge' })), false);
  assert.ok(penSizeWidths.thin < penSizeWidths.medium && penSizeWidths.medium < penSizeWidths.bold);
});

test('a line is drawn as one closed filled shape, a tap as a dot', () => {
  const points = line('a', [[0.1, 0.1], [0.2, 0.15], [0.3, 0.2], [0.4, 0.3]]).points;
  const d = strokeOutlinePath(points, 390, 520, 4.5);
  assert.match(d, /^M [\d.]+ [\d.]+ Q/);
  assert.match(d, / Z$/);
  assert.match(strokeOutlinePath(points.slice(0, 1), 390, 520, 4.5), / A /);
  assert.equal(strokeOutlinePath(points, 0, 520, 4.5), '');
  assert.equal(strokeOutlinePath([], 390, 520, 4.5), '');
  assert.equal(outlineToSvgPath([[0, 0], [1, 1]]), '');
});

test('the same line gives the same shape every time, so screen and saved image match', () => {
  const points = line('a', [[0.1, 0.1], [0.5, 0.5], [0.6, 0.2]]).points;
  assert.equal(strokeOutlinePath(points, 1080, 1440, 9), strokeOutlinePath(points, 1080, 1440, 9));
});

test('a chosen colour and size make the pen; without them it is the older pen', () => {
  assert.deepEqual(choicePen('red', 'bold', undefined), { color: penColorValues.red, outline: false, width: penSizeWidths.bold });
  assert.equal(choicePen('white', 'thin', undefined).outline, true);
  assert.deepEqual(choicePen(undefined, undefined, 'black'), pagePen('black'));
  assert.deepEqual(strokePen(line('a', [[0.1, 0.1]]), 'black'), pagePen('black'));
  assert.equal(strokePen(line('a', [[0.1, 0.1]], { color: 'blue' }), 'black').color, penColorValues.blue);
});

test('a saved image paints coloured lines with their colour', () => {
  const doodleLayer = createPageDoodleLayer([
    line('a', [[0.1, 0.1], [0.2, 0.2]], { color: 'pink', size: 'bold' }),
  ]);
  const plan = buildPageImagePlan(createPageDecorationSnapshot({ doodleLayer }), 1080);
  assert.equal(plan.strokes.length, 1);
  assert.equal(plan.strokes[0].pen.color, penColorValues.pink);
  assert.match(plan.strokes[0].d, / Z$/);
});

test('the eraser finds lines it passes over, including between far apart points', () => {
  const across = line('across', [[0.1, 0.5], [0.9, 0.5]]);
  const corner = line('corner', [[0.05, 0.05], [0.1, 0.06]]);
  const dot = line('dot', [[0.5, 0.9]]);
  assert.deepEqual(strokesHitByEraser([across, corner, dot], undefined, { order: 0, x: 0.5, y: 0.51 }), [
    across.strokeId,
  ]);
  // A fast swipe from top to bottom crosses the horizontal line between samples.
  assert.deepEqual(
    strokesHitByEraser([across, corner], { order: 0, x: 0.5, y: 0.1 }, { order: 1, x: 0.5, y: 0.95 }),
    [across.strokeId],
  );
  assert.deepEqual(strokesHitByEraser([dot], undefined, { order: 0, x: 0.51, y: 0.9 }), [dot.strokeId]);
  assert.deepEqual(strokesHitByEraser([dot], undefined, { order: 0, x: 0.1, y: 0.1 }), []);
});

test('erasing removes the named lines as one Undo step while the pen stays on', () => {
  const a = line('a', [[0.1, 0.1], [0.2, 0.2]]);
  const b = { ...line('b', [[0.5, 0.5], [0.6, 0.6]]), createdOrder: 1 };
  let state = createLocalDoodleHistoryState({
    snapshot: createPageDecorationSnapshot({ doodleLayer: createPageDoodleLayer([a, b]) }),
  });
  // Not while the pen is off.
  assert.equal(reduceLocalDoodleHistory(state, { strokeIds: [a.strokeId], type: 'erase-strokes' }), state);
  state = reduceLocalDoodleHistory(state, { type: 'start-drawing' });
  const erased = reduceLocalDoodleHistory(state, { strokeIds: [a.strokeId, 'nope'], type: 'erase-strokes' });
  assert.equal(erased.state, 'drawing');
  assert.deepEqual(erased.present.doodleLayer.strokes.map(({ strokeId }) => strokeId), [b.strokeId]);
  assert.equal(erased.past.length, state.past.length + 1);
  // Nothing matched: nothing changes.
  assert.equal(reduceLocalDoodleHistory(state, { strokeIds: ['nope'], type: 'erase-strokes' }), state);
  const undone = reduceLocalDoodleHistory(reduceLocalDoodleHistory(erased, { type: 'finish-drawing' }), { type: 'undo' });
  assert.equal(undone.present.doodleLayer.strokes.length, 2);
});

test('colour emoji Stickers are offered first, validate, have names, and get a white edge', async () => {
  const { emojiStickerKeys } = await import('../src/stickers/emojiParts.ts');
  const { resolveStickerParts, stickerDisplayNames } = await import('../src/stickers/stickerGraphics.ts');
  const { findBundledStickerDefinition, isInkedSticker, stickerTrayIds, validateBundledStickerPlacement } =
    await import('../src/stickers/stickerSchema.ts');
  assert.ok(emojiStickerKeys.length >= 12);
  for (const key of emojiStickerKeys) {
    const stickerId = `bundled-emoji-${key}-v1`;
    const definition = findBundledStickerDefinition(stickerId);
    assert.ok(definition, stickerId);
    assert.ok(stickerTrayIds.includes(stickerId));
    assert.equal(isInkedSticker(stickerId), false);
    assert.ok(stickerDisplayNames[definition.graphicKey].length > 0);
    assert.equal(
      validateBundledStickerPlacement({
        placementId: 'local-bundled-sticker-placement-abc-0',
        rotationDegrees: 0,
        scale: 1,
        stickerId,
        x: 0.5,
        y: 0.5,
        zOrder: 0,
      }),
      true,
    );
    const parts = resolveStickerParts(definition.graphicKey);
    const edges = parts.filter((part) => part.stroke === '#FFFFFF');
    assert.ok(edges.length > 0 && parts.length === edges.length * 2);
  }
  assert.ok(stickerTrayIds.indexOf('bundled-emoji-joy-v1') > 0);
});

test('the tray has tabs; animated Stickers are pictures, the graphic and pixel sets are drawn as they are', async () => {
  const { resolveStickerParts, stickerDisplayNames, stickerImageUrl } = await import('../src/stickers/stickerGraphics.ts');
  const { findBundledStickerDefinition, stickerTrayGroups, stickerTrayIds } = await import('../src/stickers/stickerSchema.ts');
  assert.deepEqual(stickerTrayGroups.map((group) => group.id), ['anim', 'orig', 'pixel', 'emoji', 'hand']);
  assert.ok(stickerTrayGroups.every((group) => group.stickerIds.length >= 10));
  assert.equal(new Set(stickerTrayIds).size, stickerTrayIds.length);
  for (const stickerId of stickerTrayIds) {
    const { graphicKey } = findBundledStickerDefinition(stickerId);
    assert.ok(stickerDisplayNames[graphicKey], graphicKey);
    const image = stickerImageUrl(graphicKey);
    const parts = resolveStickerParts(graphicKey);
    if (graphicKey.startsWith('anim-')) {
      assert.match(image, /^stickers\/anim\/[a-z-]+\.webp$/);
      assert.equal(parts.length, 0);
    } else {
      assert.equal(image, undefined);
      assert.ok(parts.length > 0, graphicKey);
    }
    if (/^(orig|pixel)-/.test(graphicKey)) {
      assert.ok(parts.every((part) => part.stroke !== '#FFFFFF' || part.fill !== 'none'), 'no added white edge');
    }
  }
});
