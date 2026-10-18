import assert from 'node:assert/strict';
import test from 'node:test';

import { orderPostTargets, pendingTargets, toggleTarget } from '../src/group/postTargets.ts';

const groups = [
  { id: 'a', name: 'A', timezone: 'Asia/Tokyo' },
  { id: 'b', name: 'B', timezone: 'Asia/Tokyo' },
  { id: 'c', name: 'C', timezone: 'Asia/Tokyo' },
];

test('the Group on screen comes first, the others keep their order', () => {
  assert.deepEqual(
    orderPostTargets(groups, 'b').map((group) => group.id),
    ['b', 'a', 'c'],
  );
  assert.deepEqual(
    orderPostTargets(groups, 'missing').map((group) => group.id),
    ['a', 'b', 'c'],
  );
});

test('toggling adds and removes, but never empties the selection', () => {
  assert.deepEqual(toggleTarget(['a'], 'c', []), ['a', 'c']);
  assert.deepEqual(toggleTarget(['a', 'c'], 'a', []), ['c']);
  assert.deepEqual(toggleTarget(['a'], 'a', []), ['a']);
});

test('a Group already posted to cannot be toggled', () => {
  assert.deepEqual(toggleTarget(['a', 'b'], 'a', ['a']), ['a', 'b']);
  assert.deepEqual(toggleTarget(['b'], 'a', ['a']), ['b']);
});

test('a retry sends only the Groups not posted to yet', () => {
  assert.deepEqual(pendingTargets(['a', 'b', 'c'], ['a']), ['b', 'c']);
  assert.deepEqual(pendingTargets(['a', 'b'], ['a', 'b']), []);
});
