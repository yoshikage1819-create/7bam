import assert from 'node:assert/strict';
import test from 'node:test';

import { createPageDoodleLayer } from '../src/doodle/strokeSchema.ts';
import { createPageDecorationSnapshot } from '../src/stickers/stickerSchema.ts';
import {
  createLocalDoodleHistoryState,
  localDoodleEditableAccess,
  localDoodleHistoryLimit,
  reduceLocalDoodleHistory,
} from '../src/mocks/doodleHistory.ts';

const stroke = (id, createdOrder = 0) => ({
  strokeId: `local-doodle-stroke-${id}`,
  createdOrder,
  points: [
    { order: 0, x: 0.25, y: 0.4 },
    { order: 1, x: 0.75, y: 0.6 },
  ],
});
const layer = (...strokes) => createPageDecorationSnapshot({ doodleLayer: createPageDoodleLayer(strokes) });
const reduce = (state, action) => reduceLocalDoodleHistory(state, action);
const completeWhileDrawing = (state, value) =>
  reduce(reduce(state, { type: 'start-drawing' }), {
    stroke: value,
    type: 'complete-stroke',
  });
const addStroke = (state, id, createdOrder = state.present.doodleLayer.strokes.length) =>
  reduce(completeWhileDrawing(state, stroke(id, createdOrder)), { type: 'finish-drawing' });
const startSave = (state, id = 'local-save-1') =>
  reduce(state, { requestId: id, type: 'start-local-save' });

test('local Doodle history behavior: one completed stroke is one operation and can Undo and Redo', () => {
  const added = addStroke(createLocalDoodleHistoryState(), 'one');
  const undone = reduce(added, { type: 'undo' });
  const redone = reduce(undone, { type: 'redo' });

  assert.equal(added.past.length, 1);
  assert.equal(undone.present.doodleLayer.strokes.length, 0);
  assert.equal(redone.present.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-one');
  assert.equal(redone.present.doodleLayer.strokes[0], added.present.doodleLayer.strokes[0]);
});

test('local Doodle history behavior: a new stroke after Undo discards Redo history', () => {
  const undone = reduce(addStroke(createLocalDoodleHistoryState(), 'one'), { type: 'undo' });
  const replaced = addStroke(undone, 'two');

  assert.equal(replaced.future.length, 0);
  assert.equal(replaced.present.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-two');
});

test('local Doodle history behavior: only the latest 20 completed operations remain undoable', () => {
  let state = createLocalDoodleHistoryState();
  for (let index = 1; index <= localDoodleHistoryLimit + 1; index += 1) {
    state = addStroke(state, String(index), index - 1);
  }

  assert.equal(state.past.length, localDoodleHistoryLimit);
  for (let index = 0; index < localDoodleHistoryLimit; index += 1) {
    state = reduce(state, { type: 'undo' });
  }
  assert.equal(state.present.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-1');
  assert.equal(reduce(state, { type: 'undo' }), state);
});

test('local Doodle history behavior: clear is one operation and clear Undo Redo restores and clears the same strokes', () => {
  const beforeClear = addStroke(createLocalDoodleHistoryState(), 'one');
  const originalStroke = beforeClear.present.doodleLayer.strokes[0];
  const cleared = reduce(beforeClear, { type: 'clear' });
  const restored = reduce(cleared, { type: 'undo' });
  const clearedAgain = reduce(restored, { type: 'redo' });

  assert.equal(cleared.present.doodleLayer.strokes.length, 0);
  assert.equal(cleared.past.length, 2);
  assert.equal(restored.present.doodleLayer.strokes[0], originalStroke);
  assert.equal(clearedAgain.present.doodleLayer.strokes.length, 0);
  assert.equal(reduce(createLocalDoodleHistoryState(), { type: 'clear' }).past.length, 0);
});

test('local Doodle history behavior: duplicate release and invalid stroke do not create another operation', () => {
  const drawing = completeWhileDrawing(createLocalDoodleHistoryState(), stroke('one'));
  const duplicate = reduce(drawing, { stroke: stroke('one'), type: 'complete-stroke' });
  const invalid = reduce(drawing, {
    stroke: { ...stroke('invalid'), points: [{ order: 0, x: Number.NaN, y: 0.5 }] },
    type: 'complete-stroke',
  });

  assert.equal(drawing.state, 'drawing');
  assert.equal(drawing.past.length, 1);
  assert.equal(duplicate, drawing);
  assert.equal(invalid, drawing);
});

test('local Doodle history behavior: active points and cancelled drawing do not advance history or revision', () => {
  const initial = createLocalDoodleHistoryState();
  const drawing = reduce(initial, { type: 'start-drawing' });
  const cancelled = reduce(drawing, { type: 'finish-drawing' });

  assert.equal(drawing.present, initial.present);
  assert.equal(drawing.past.length, 0);
  assert.equal(drawing.expectedRevision, initial.expectedRevision);
  assert.equal(cancelled.present, initial.present);
  assert.equal(cancelled.expectedRevision, initial.expectedRevision);
  assert.equal(cancelled.state, 'idle');
});

test('local Doodle history behavior: saving rejects Doodle mutations and does not create history', () => {
  const saving = startSave(addStroke(createLocalDoodleHistoryState(), 'one'));
  const rejected = addStroke(saving, 'two');

  assert.equal(rejected, saving);
  assert.equal(rejected.past.length, 1);
  assert.equal(rejected.present.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-one');
});

test('local Doodle history behavior: all non-mine lock states fail closed', () => {
  for (const lockStatus of ['free', 'other', 'expired', 'completed', 'unknown']) {
    const state = createLocalDoodleHistoryState({ access: { ...localDoodleEditableAccess, lockStatus } });
    assert.equal(state.state, 'read-only');
    assert.equal(addStroke(state, lockStatus), state);
  }
});

test('local Doodle history behavior: completed, unknown lock, unavailable lease, and non-ready screens fail closed', () => {
  const unavailableAccesses = [
    { ...localDoodleEditableAccess, zineStatus: 'completed' },
    { ...localDoodleEditableAccess, lockStatus: 'unknown' },
    { ...localDoodleEditableAccess, leaseStatus: 'unavailable' },
    { ...localDoodleEditableAccess, screenStatus: 'loading' },
    { ...localDoodleEditableAccess, screenStatus: 'error' },
    { ...localDoodleEditableAccess, screenStatus: 'retrying' },
  ];
  for (const access of unavailableAccesses) {
    const state = createLocalDoodleHistoryState({ access });
    assert.equal(state.state, 'read-only');
    assert.equal(addStroke(state, 'rejected'), state);
  }
});

test('local Doodle history behavior: lock loss discards an unfinished stroke without changing history', () => {
  const initial = createLocalDoodleHistoryState();
  const drawing = reduce(initial, { type: 'start-drawing' });
  const lostLock = reduce(drawing, {
    access: { ...localDoodleEditableAccess, lockStatus: 'other' },
    type: 'set-access',
  });
  const rejected = reduce(lostLock, { stroke: stroke('rejected'), type: 'complete-stroke' });

  assert.equal(lostLock.state, 'read-only');
  assert.equal(lostLock.present, initial.present);
  assert.equal(lostLock.past.length, 0);
  assert.equal(lostLock.expectedRevision, initial.expectedRevision);
  assert.equal(rejected, lostLock);
});

test('local Doodle history behavior: a matching expected revision acknowledges exactly once', () => {
  const saving = startSave(addStroke(createLocalDoodleHistoryState(), 'one'));
  const acknowledged = reduce(saving, { expectedRevision: 1, requestId: 'local-save-1', type: 'acknowledge-local-save' });
  const duplicate = reduce(acknowledged, { expectedRevision: 1, requestId: 'local-save-1', type: 'acknowledge-local-save' });

  assert.equal(acknowledged.expectedRevision, 2);
  assert.equal(acknowledged.lastSavedSnapshot.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-one');
  assert.equal(duplicate, acknowledged);
});

test('local Doodle history behavior: stale acknowledgement becomes conflict without advancing revision or auto-merging', () => {
  const saving = startSave(addStroke(createLocalDoodleHistoryState(), 'one'));
  const conflict = reduce(saving, { expectedRevision: 0, requestId: 'local-save-1', type: 'acknowledge-local-save' });

  assert.equal(conflict.state, 'conflict');
  assert.equal(conflict.expectedRevision, 1);
  assert.equal(conflict.present.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-one');
  assert.equal(conflict.lastSavedSnapshot.doodleLayer.strokes.length, 0);
});

test('local Doodle history behavior: failed local save retries the same shared snapshot without adding history', () => {
  const dirty = addStroke(createLocalDoodleHistoryState(), 'one');
  const failed = reduce(dirty, { type: 'preview-local-save-failure' });
  const retry = reduce(failed, { serverRevision: 1, type: 'retry-local-save' });

  assert.equal(retry.state, 'saving');
  assert.equal(retry.present, dirty.present);
  assert.equal(retry.past.length, dirty.past.length);
  assert.equal(retry.pendingSave?.snapshot, dirty.present);
  assert.equal(retry.pendingSave?.expectedRevision, 1);
});

test('local Doodle history behavior: recovery requires a matching local fixture revision', () => {
  const dirty = addStroke(createLocalDoodleHistoryState(), 'one');
  const lostLock = reduce(dirty, { access: { ...localDoodleEditableAccess, leaseStatus: 'unavailable' }, type: 'set-access' });
  const restoredAccess = reduce(lostLock, { access: localDoodleEditableAccess, type: 'set-access' });
  const latest = layer(stroke('latest'));
  const recovered = reduce(restoredAccess, { latestSnapshot: latest, serverRevision: 1, type: 'recover-local-lock' });
  const conflict = reduce(restoredAccess, { latestSnapshot: latest, serverRevision: 2, type: 'recover-local-lock' });

  assert.equal(recovered.state, 'idle');
  assert.equal(recovered.present.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-one');
  assert.equal(conflict.state, 'conflict');
  assert.equal(conflict.lastSavedSnapshot.doodleLayer.strokes[0]?.strokeId, 'local-doodle-stroke-latest');
});

test('local Doodle history behavior: conflict retry and latest adoption preserve revision boundaries', () => {
  const conflict = reduce(startSave(addStroke(createLocalDoodleHistoryState(), 'one')), { expectedRevision: 0, requestId: 'local-save-1', type: 'acknowledge-local-save' });
  const rejectedRetry = reduce(conflict, { serverRevision: 2, type: 'retry-local-save' });
  const retry = reduce(conflict, { serverRevision: 1, type: 'retry-local-save' });
  const latest = layer(stroke('latest'));
  const adopted = reduce(conflict, { latestSnapshot: latest, serverRevision: 2, type: 'adopt-latest-local-snapshot' });

  assert.equal(rejectedRetry.state, 'conflict');
  assert.equal(retry.state, 'saving');
  assert.equal(retry.pendingSave?.expectedRevision, 1);
  assert.equal(adopted.state, 'idle');
  assert.equal(adopted.present, latest);
  assert.equal(adopted.past.length, 0);
  assert.equal(adopted.future.length, 0);
});
