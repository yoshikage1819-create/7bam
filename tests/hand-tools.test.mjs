import assert from 'node:assert/strict';
import test from 'node:test';

import { validateDoodleStroke } from '../src/doodle/strokeSchema.ts';
import { createLocalDoodleHistoryState, reduceLocalDoodleHistory } from '../src/mocks/doodleHistory.ts';
import { buildPageImagePlan, pagePen } from '../src/demo/pageImage.ts';
import { resolveStickerParts } from '../src/stickers/stickerGraphics.ts';
import {
  bundledStickerCatalog,
  cleanHandText,
  createPageDecorationSnapshot,
  handTextMaxLength,
  handTextStickerId,
  isInkedSticker,
  stickerTrayIds,
  validateBundledStickerPlacement,
} from '../src/stickers/stickerSchema.ts';

const stroke = (extra = {}) => ({
  createdOrder: 0,
  points: [
    { order: 0, x: 0.1, y: 0.1 },
    { order: 1, x: 0.2, y: 0.2 },
  ],
  strokeId: 'local-doodle-stroke-abc-0',
  ...extra,
});
const placement = (extra = {}) => ({
  placementId: 'local-bundled-sticker-placement-abc-0',
  rotationDegrees: 0,
  scale: 1,
  stickerId: 'bundled-hand-ring-v1',
  x: 0.5,
  y: 0.5,
  zOrder: 0,
  ...extra,
});

test('a line may name its ink; an unknown ink is refused', () => {
  assert.equal(validateDoodleStroke(stroke()), true);
  assert.equal(validateDoodleStroke(stroke({ ink: 'black' })), true);
  assert.equal(validateDoodleStroke(stroke({ ink: 'white' })), true);
  assert.equal(validateDoodleStroke(stroke({ ink: 'red' })), false);
  assert.equal(validateDoodleStroke(stroke({ color: 'black' })), true);
  assert.equal(validateDoodleStroke(stroke({ color: 'gold' })), false);
  assert.equal(validateDoodleStroke(stroke({ width: 3 })), false);
});

test('the tray offers only the hand-drawn set and tape; the older set still validates', () => {
  assert.ok(stickerTrayIds.length >= 10);
  assert.ok(stickerTrayIds.every((id) => /^bundled-(anim-|orig-|pixel-|emoji-|hand-|tape-)/.test(id)));
  assert.ok(stickerTrayIds[0].startsWith("bundled-anim-"));
  assert.ok(!stickerTrayIds.includes(handTextStickerId));
  assert.equal(validateBundledStickerPlacement(placement({ stickerId: bundledStickerCatalog[0].stickerId })), true);
  assert.equal(isInkedSticker('bundled-tape-v1'), false);
  assert.equal(isInkedSticker(bundledStickerCatalog[0].stickerId), false);
});

test('ink belongs to hand-drawn marks and words only; words need clean text', () => {
  assert.equal(validateBundledStickerPlacement(placement({ ink: 'white' })), true);
  assert.equal(validateBundledStickerPlacement(placement({ ink: 'blue' })), false);
  assert.equal(validateBundledStickerPlacement(placement({ ink: 'white', stickerId: 'bundled-tape-v1' })), false);
  assert.equal(validateBundledStickerPlacement(placement({ stickerId: handTextStickerId, text: 'まじで' })), true);
  assert.equal(validateBundledStickerPlacement(placement({ stickerId: handTextStickerId })), false);
  assert.equal(validateBundledStickerPlacement(placement({ stickerId: handTextStickerId, text: '  two  spaces ' })), false);
  assert.equal(validateBundledStickerPlacement(placement({ text: 'not words' })), false);
  assert.equal(cleanHandText('  a   b  '), 'a b');
  assert.equal([...cleanHandText('あ'.repeat(80))].length, handTextMaxLength);
});

test('switching the ink of a placed mark is one Undo step', () => {
  const snapshot = createPageDecorationSnapshot({ bundledStickerPlacements: [placement()] });
  let state = createLocalDoodleHistoryState({ snapshot });
  state = reduceLocalDoodleHistory(state, { ink: 'white', placementId: placement().placementId, type: 'set-bundled-sticker-ink' });
  assert.equal(state.present.bundledStickerPlacements[0].ink, 'white');
  assert.equal(state.past.length, 1);
  const same = reduceLocalDoodleHistory(state, { ink: 'white', placementId: placement().placementId, type: 'set-bundled-sticker-ink' });
  assert.equal(same, state);
  state = reduceLocalDoodleHistory(state, { type: 'undo' });
  assert.equal(state.present.bundledStickerPlacements[0].ink, undefined);
});

test('a line with its own ink keeps it; one without uses the Page ink', () => {
  const snapshot = createPageDecorationSnapshot({
    doodleLayer: {
      coordinateSpace: 'page-normalized-top-left-v1',
      fixedPenVersion: 'beta-fixed-pen-v1',
      schemaVersion: 1,
      strokes: [stroke(), stroke({ createdOrder: 1, ink: 'black', strokeId: 'local-doodle-stroke-abc-1' })],
      styleToken: 'doodle-fixed-pen-v1',
    },
  });
  const plan = buildPageImagePlan(snapshot, 390);
  assert.deepEqual(plan.strokes.map((item) => item.pen), [pagePen(undefined), pagePen('black')]);
});

test('white marks get a dark edge, black ones none; words are planned as text', () => {
  const white = resolveStickerParts('hand-ring-v1', 'white');
  const black = resolveStickerParts('hand-ring-v1', 'black');
  assert.equal(white.length, black.length + 1);
  assert.equal(black[0].stroke, '#111111');
  assert.equal(resolveStickerParts('tape-v1')[0].opacity, 0.82);
  const words = createPageDecorationSnapshot({
    bundledStickerPlacements: [placement({ ink: 'white', stickerId: handTextStickerId, text: 'FAKE GREEN' })],
  });
  const plan = buildPageImagePlan(words, 1080);
  assert.equal(plan.stickers[0].text.value, 'FAKE GREEN');
  assert.equal(plan.stickers[0].text.color, '#FFFFFF');
  assert.equal(plan.stickers[0].text.outline, true);
  assert.equal(plan.stickers[0].parts.length, 0);
});
