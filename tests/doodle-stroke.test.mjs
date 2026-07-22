import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createEmptyPageDoodleLayer,
  createLocalDoodleStrokeId,
  createPageDoodleLayer,
  normalizePagePoint,
  validateDoodleStroke,
  validatePageDoodleLayer,
} from '../src/doodle/strokeSchema.ts';
import { pointsToSvgPath } from '../src/doodle/svgPath.ts';

const point = (order, x, y) => ({ order, x, y });
const stroke = (strokeId = 'local-doodle-stroke-test-1', points = [point(0, 0.25, 0.5)]) => ({
  strokeId,
  createdOrder: 0,
  points,
});

test('Doodle schema accepts only the literal Page-local fixed-pen layer shape', () => {
  const value = createPageDoodleLayer([stroke()]);
  assert.ok(value);
  assert.equal(validatePageDoodleLayer(value), true);
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.strokes), true);
  assert.equal(Object.isFrozen(value.strokes[0]), true);
  assert.equal(Object.isFrozen(value.strokes[0].points), true);
  assert.equal(validatePageDoodleLayer(createEmptyPageDoodleLayer()), true);
  assert.equal(createLocalDoodleStrokeId('session1', 2), 'local-doodle-stroke-session1-2');
  assert.equal(createLocalDoodleStrokeId('../unsafe', 2), undefined);
});

test('Doodle schema rejects nonfinite, out-of-range, discontinuous, duplicate, and unsafe values', () => {
  for (const points of [
    [point(0, Number.NaN, 0.5)],
    [point(0, Number.POSITIVE_INFINITY, 0.5)],
    [point(0, -0.01, 0.5)],
    [point(0, 1.01, 0.5)],
    [point(1, 0.5, 0.5)],
  ]) {
    assert.equal(validateDoodleStroke(stroke('local-doodle-stroke-invalid-1', points)), false);
  }
  assert.equal(validateDoodleStroke(stroke('')), false);
  const duplicate = createEmptyPageDoodleLayer();
  assert.equal(validatePageDoodleLayer({ ...duplicate, strokes: [stroke(), stroke()] }), false);
});

test('Doodle schema rejects unknown literals and extra SVG, executable, background, or brush fields', () => {
  const valid = createPageDoodleLayer([stroke()]);
  for (const value of [
    { ...valid, schemaVersion: 2 },
    { ...valid, coordinateSpace: 'pixels' },
    { ...valid, fixedPenVersion: 'brush-v2' },
    { ...valid, styleToken: 'arbitrary-color' },
    { ...valid, d: 'M 0 0' },
    { ...valid, background: '#fff' },
    { ...valid, executable: 'alert(1)' },
    { ...valid, brush: { width: 99 } },
  ]) {
    assert.equal(validatePageDoodleLayer(value), false);
  }
});

test('normalized Page coordinates require finite positive bounds and discard points outside the Page', () => {
  assert.deepEqual(normalizePagePoint({ height: 100, locationX: 50, locationY: 25, order: 0, width: 200 }), point(0, 0.25, 0.25));
  assert.equal(normalizePagePoint({ height: 0, locationX: 0, locationY: 0, order: 0, width: 100 }), undefined);
  assert.equal(normalizePagePoint({ height: 100, locationX: -1, locationY: 0, order: 0, width: 100 }), undefined);
  assert.equal(normalizePagePoint({ height: 100, locationX: Number.NaN, locationY: 0, order: 0, width: 100 }), undefined);
});

test('SVG path derivation covers zero, one, two, and multiple normalized points', () => {
  assert.equal(pointsToSvgPath([], 200, 100), '');
  assert.equal(pointsToSvgPath([point(0, 0.25, 0.5)], 200, 100), 'M 50 50 L 50 50');
  assert.equal(pointsToSvgPath([point(0, 0, 0), point(1, 1, 1)], 200, 100), 'M 0 0 L 200 100');
  assert.equal(pointsToSvgPath([point(0, 0, 0), point(1, 0.5, 0.5), point(2, 1, 1)], 200, 100), 'M 0 0 L 100 50 L 200 100');
});

test('SVG path is regenerated for Page resize without mutating normalized points', () => {
  const points = Object.freeze([Object.freeze(point(0, 0.25, 0.5)), Object.freeze(point(1, 0.75, 1))]);
  const before = structuredClone(points);
  assert.equal(pointsToSvgPath(points, 100, 100), 'M 25 50 L 75 100');
  assert.equal(pointsToSvgPath(points, 200, 50), 'M 50 25 L 150 50');
  assert.deepEqual(points, before);
});

test('SVG path fails closed instead of emitting NaN or Infinity', () => {
  for (const path of [
    pointsToSvgPath([point(0, Number.NaN, 0)], 100, 100),
    pointsToSvgPath([point(0, 0, Number.POSITIVE_INFINITY)], 100, 100),
    pointsToSvgPath([point(0, 0, 0)], Number.NaN, 100),
    pointsToSvgPath([point(0, 0, 0)], 100, 0),
  ]) {
    assert.equal(path, '');
    assert.doesNotMatch(path, /NaN|Infinity/);
  }
});
