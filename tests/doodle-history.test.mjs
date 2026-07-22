import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createLocalDoodleHistoryState,
  localDoodleEditableAccess,
  localDoodleHistoryLimit,
  reduceLocalDoodleHistory,
} from '../src/mocks/doodleHistory.ts';

const stroke = (id) => ({ id, label: `Local mock stroke ${id}` });

const reduce = (state, action) => reduceLocalDoodleHistory(state, action);

const addStroke = (state, id) =>
  reduce(reduce(state, { type: 'start-drawing' }), {
    stroke: stroke(id),
    type: 'complete-stroke',
  });

const startSave = (state, id = 'local-save-1') =>
  reduce(state, { requestId: id, type: 'start-local-save' });

test('local Doodle history behavior: one completed operation can Undo and Redo', () => {
  const added = addStroke(createLocalDoodleHistoryState(), 'one');
  const undone = reduce(added, { type: 'undo' });
  const redone = reduce(undone, { type: 'redo' });

  assert.equal(undone.present.length, 0);
  assert.equal(redone.present[0]?.id, 'one');
});

test('local Doodle history behavior: a new operation after Undo discards Redo history', () => {
  const undone = reduce(addStroke(createLocalDoodleHistoryState(), 'one'), {
    type: 'undo',
  });
  const replaced = addStroke(undone, 'two');

  assert.equal(replaced.future.length, 0);
  assert.equal(replaced.present[0]?.id, 'two');
});

test('local Doodle history behavior: only the latest 20 completed operations remain undoable', () => {
  let state = createLocalDoodleHistoryState();
  for (let index = 1; index <= localDoodleHistoryLimit + 1; index += 1) {
    state = addStroke(state, String(index));
  }

  assert.equal(state.past.length, localDoodleHistoryLimit);
  for (let index = 0; index < localDoodleHistoryLimit; index += 1) {
    state = reduce(state, { type: 'undo' });
  }
  assert.equal(state.present[0]?.id, '1');
  assert.equal(reduce(state, { type: 'undo' }), state);
});

test('local Doodle history behavior: clear is one undoable operation and an empty clear is a no-op', () => {
  const beforeClear = addStroke(createLocalDoodleHistoryState(), 'one');
  const cleared = reduce(beforeClear, { type: 'clear' });
  const restored = reduce(cleared, { type: 'undo' });

  assert.equal(cleared.present.length, 0);
  assert.equal(cleared.past.length, 2);
  assert.equal(restored.present[0]?.id, 'one');
  assert.equal(reduce(createLocalDoodleHistoryState(), { type: 'clear' }).past.length, 0);
});

test('local Doodle history behavior: saving rejects Doodle mutations and does not create history', () => {
  const saving = startSave(addStroke(createLocalDoodleHistoryState(), 'one'));
  const rejected = addStroke(saving, 'two');

  assert.equal(rejected, saving);
  assert.equal(rejected.past.length, 1);
  assert.equal(rejected.present[0]?.id, 'one');
});

test('local Doodle history behavior: all non-mine lock states fail closed', () => {
  for (const lockStatus of ['free', 'other', 'expired', 'completed', 'unknown']) {
    const state = createLocalDoodleHistoryState({
      access: { ...localDoodleEditableAccess, lockStatus },
    });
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

test('local Doodle history behavior: a matching expected revision acknowledges exactly once', () => {
  const saving = startSave(addStroke(createLocalDoodleHistoryState(), 'one'));
  const acknowledged = reduce(saving, {
    expectedRevision: 1,
    requestId: 'local-save-1',
    type: 'acknowledge-local-save',
  });
  const duplicate = reduce(acknowledged, {
    expectedRevision: 1,
    requestId: 'local-save-1',
    type: 'acknowledge-local-save',
  });

  assert.equal(acknowledged.expectedRevision, 2);
  assert.equal(acknowledged.lastSavedSnapshot[0]?.id, 'one');
  assert.equal(duplicate, acknowledged);
});

test('local Doodle history behavior: stale acknowledgement becomes conflict without advancing revision or auto-merging', () => {
  const saving = startSave(addStroke(createLocalDoodleHistoryState(), 'one'));
  const conflict = reduce(saving, {
    expectedRevision: 0,
    requestId: 'local-save-1',
    type: 'acknowledge-local-save',
  });

  assert.equal(conflict.state, 'conflict');
  assert.equal(conflict.expectedRevision, 1);
  assert.equal(conflict.present[0]?.id, 'one');
  assert.equal(conflict.lastSavedSnapshot.length, 0);
});

test('local Doodle history behavior: failed local save retries the same unsaved snapshot without adding history', () => {
  const dirty = addStroke(createLocalDoodleHistoryState(), 'one');
  const failed = reduce(dirty, { type: 'preview-local-save-failure' });
  const retry = reduce(failed, { serverRevision: 1, type: 'retry-local-save' });

  assert.equal(retry.state, 'saving');
  assert.equal(retry.present[0]?.id, 'one');
  assert.equal(retry.past.length, dirty.past.length);
  assert.equal(retry.pendingSave?.expectedRevision, 1);
});

test('local Doodle history behavior: lock loss rejects later mutations and preserves unsaved local work as unsaved', () => {
  const dirty = addStroke(createLocalDoodleHistoryState(), 'one');
  const lostLock = reduce(dirty, {
    access: { ...localDoodleEditableAccess, lockStatus: 'other' },
    type: 'set-access',
  });

  assert.equal(lostLock.state, 'read-only');
  assert.equal(addStroke(lostLock, 'two'), lostLock);
  assert.equal(lostLock.lastSavedSnapshot.length, 0);
  assert.equal(lostLock.present[0]?.id, 'one');
});

test('local Doodle history behavior: recovery requires a matching local fixture revision', () => {
  const dirty = addStroke(createLocalDoodleHistoryState(), 'one');
  const lostLock = reduce(dirty, {
    access: { ...localDoodleEditableAccess, leaseStatus: 'unavailable' },
    type: 'set-access',
  });
  const restoredAccess = reduce(lostLock, {
    access: localDoodleEditableAccess,
    type: 'set-access',
  });
  const recovered = reduce(restoredAccess, {
    latestSnapshot: [stroke('latest')],
    serverRevision: 1,
    type: 'recover-local-lock',
  });
  const conflict = reduce(restoredAccess, {
    latestSnapshot: [stroke('latest')],
    serverRevision: 2,
    type: 'recover-local-lock',
  });

  assert.equal(recovered.state, 'idle');
  assert.equal(recovered.present[0]?.id, 'one');
  assert.equal(conflict.state, 'conflict');
  assert.equal(conflict.present[0]?.id, 'one');
  assert.equal(conflict.lastSavedSnapshot[0]?.id, 'latest');
});

test('local Doodle history behavior: conflict retry only starts at the same revision and latest adoption discards local work', () => {
  const conflict = reduce(startSave(addStroke(createLocalDoodleHistoryState(), 'one')), {
    expectedRevision: 0,
    requestId: 'local-save-1',
    type: 'acknowledge-local-save',
  });
  const rejectedRetry = reduce(conflict, {
    serverRevision: 2,
    type: 'retry-local-save',
  });
  const retry = reduce(conflict, { serverRevision: 1, type: 'retry-local-save' });
  const latest = [stroke('latest')];
  const adopted = reduce(conflict, {
    latestSnapshot: latest,
    serverRevision: 2,
    type: 'adopt-latest-local-snapshot',
  });

  assert.equal(rejectedRetry.state, 'conflict');
  assert.equal(retry.state, 'saving');
  assert.equal(retry.pendingSave?.expectedRevision, 1);
  assert.equal(adopted.state, 'idle');
  assert.equal(adopted.present[0]?.id, 'latest');
  assert.equal(adopted.past.length, 0);
  assert.equal(adopted.future.length, 0);
});
