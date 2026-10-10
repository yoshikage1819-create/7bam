import assert from 'node:assert/strict';
import test from 'node:test';

import { createFakeGroupApi, fakeGroupId } from '../src/group/groupApiFake.ts';
import {
  initialEditorSyncState,
  reduceEditorSync,
  resolveRetryAfterUnknownSave,
} from '../src/group/groupLogic.ts';
import {
  createLocalBundledStickerPlacementId,
  createPageDecorationSnapshot,
} from '../src/stickers/stickerSchema.ts';

function withSticker(sessionId, x) {
  return createPageDecorationSnapshot({
    bundledStickerPlacements: [
      {
        placementId: createLocalBundledStickerPlacementId(sessionId, 0),
        rotationDegrees: 0,
        scale: 1,
        stickerId: 'bundled-provisional-heart-v1',
        x,
        y: 0.5,
        zOrder: 0,
      },
    ],
  });
}

async function setupLockedPage() {
  const api = createFakeGroupApi({ autoApproveMs: 5, delayMs: 0 });
  const zine = (await api.listZines(fakeGroupId)).find((candidate) => candidate.status === 'editing');
  const page = (await api.listZinePages(zine.id)).find((candidate) => !candidate.lockHolder);
  const lock = await api.acquirePageLock(page.id);
  assert.equal(lock.acquired, true);
  return { api, expectedRevision: lock.revision, pageId: page.id };
}

// The editor state after a save request failed in flight: read-only, offline, dirty.
function offlineAfterSave(revision) {
  return [
    {
      result: { acquired: true, decoration: createPageDecorationSnapshot(), revision, zineStatus: 'editing' },
      type: 'lock-result',
    },
    { type: 'local-change' },
    { type: 'save-started' },
    { type: 'request-failed' },
  ].reduce(reduceEditorSync, initialEditorSyncState);
}

test('a save whose response was lost is recognised as already saved on retry', async () => {
  const { api, expectedRevision, pageId } = await setupLockedPage();
  const local = withSticker('mine', 0.3);

  // The request reaches the server and succeeds; the client never hears back.
  const saved = await api.savePage(pageId, expectedRevision, local);
  assert.equal(saved.saved, true);

  // Retry re-acquires the lock and learns the current page.
  const lock = await api.acquirePageLock(pageId);
  assert.equal(lock.acquired, true);
  const outcome = resolveRetryAfterUnknownSave({
    expectedRevision,
    local,
    serverDecoration: lock.decoration,
    serverRevision: lock.revision,
  });
  assert.deepEqual(outcome, { kind: 'already-saved', revision: saved.revision });

  // Without the decision the editor would call this stale.
  const offline = offlineAfterSave(expectedRevision);
  assert.equal(reduceEditorSync(offline, { result: lock, type: 'lock-result' }).reason, 'stale-revision');

  // With it, the editor continues at the server revision with nothing unsaved.
  const recovered = reduceEditorSync(offline, { revision: outcome.revision, type: 'save-recovered' });
  const resumed = reduceEditorSync(recovered, { result: lock, type: 'lock-result' });
  assert.equal(resumed.mode, 'editable');
  assert.equal(resumed.dirty, false);
  assert.equal(resumed.revision, saved.revision);

  // And the next real save from there is accepted.
  const next = await api.savePage(pageId, resumed.revision, withSticker('mine', 0.4));
  assert.equal(next.saved, true);
});

test('if the page moved on with other content, the retry stays stale and nothing is overwritten', async () => {
  const { api, expectedRevision, pageId } = await setupLockedPage();
  const local = withSticker('mine', 0.3);
  const theirs = withSticker('theirs', 0.7);

  // Someone else's save lands first; ours never reached the server.
  const other = await api.savePage(pageId, expectedRevision, theirs);
  assert.equal(other.saved, true);

  const lock = await api.acquirePageLock(pageId);
  const outcome = resolveRetryAfterUnknownSave({
    expectedRevision,
    local,
    serverDecoration: lock.decoration,
    serverRevision: lock.revision,
  });
  assert.deepEqual(outcome, { kind: 'stale' });

  const stale = reduceEditorSync(offlineAfterSave(expectedRevision), {
    result: lock,
    type: 'lock-result',
  });
  assert.equal(stale.mode, 'read-only');
  assert.equal(stale.reason, 'stale-revision');
  assert.equal(stale.dirty, true);

  // The server still holds the other save.
  assert.deepEqual((await api.acquirePageLock(pageId)).decoration, theirs);
});

test('a request that never reached the server is unchanged and is sent again', async () => {
  const { api, expectedRevision, pageId } = await setupLockedPage();
  const lock = await api.acquirePageLock(pageId);
  const outcome = resolveRetryAfterUnknownSave({
    expectedRevision,
    local: withSticker('mine', 0.3),
    serverDecoration: lock.decoration,
    serverRevision: lock.revision,
  });
  assert.deepEqual(outcome, { kind: 'unchanged' });
  const resumed = reduceEditorSync(offlineAfterSave(expectedRevision), {
    result: lock,
    type: 'lock-result',
  });
  assert.equal(resumed.mode, 'editable');
  assert.equal(resumed.dirty, true);
});
