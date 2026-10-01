import assert from 'node:assert/strict';
import test from 'node:test';

import { pointsToSvgPath } from '../src/doodle/svgPath.ts';

test('pointsToSvgPath scales normalized points and serializes rounded path coordinates', () => {
  const points = [
    { order: 0, x: -0, y: 0.123456 },
    { order: 1, x: 0.333333, y: 0.666667 },
  ];

  assert.equal(
    pointsToSvgPath(points, 300, 100),
    'M 0 12.3456 L 99.9999 66.6667',
  );
});
