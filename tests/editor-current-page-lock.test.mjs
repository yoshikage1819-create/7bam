import assert from 'node:assert/strict';
import test from 'node:test';

import {
  deriveCurrentPageLock,
  resolveLockStatusFromAccess,
} from '../src/editor/currentPageLock.ts';
import { editorMock } from '../src/mocks/editor.ts';
import {
  canEditAccess,
  createLocalDoodleHistoryState,
  localDoodleEditableAccess,
  reduceLocalDoodleHistory,
} from '../src/mocks/doodleHistory.ts';

const currentPage = editorMock.pages.find(
  (page) => page.id === editorMock.currentPageId,
);

test('current Page lock display is editable-looking only when Doodle access is editable', () => {
  const lockStatuses = ['free', 'mine', 'other', 'expired', 'completed', 'unknown'];
  const leaseStatuses = ['confirmed', 'unavailable'];
  const zineStatuses = ['editing', 'completed'];

  for (const lockStatus of lockStatuses) {
    for (const leaseStatus of leaseStatuses) {
      for (const zineStatus of zineStatuses) {
        const access = { leaseStatus, lockStatus, screenStatus: 'ready', zineStatus };
        const derived = deriveCurrentPageLock(currentPage, editorMock.pages, access);

        assert.equal(
          derived.lockStatus === 'mine',
          canEditAccess(access),
          JSON.stringify(access),
        );
        assert.equal(derived.id, currentPage.id);
        assert.equal(derived.pageLabel, currentPage.pageLabel);
      }
    }
  }
});

test('unconfirmable lock evidence fails closed to a read-only lock status', () => {
  assert.equal(
    resolveLockStatusFromAccess({ ...localDoodleEditableAccess, lockStatus: 'unknown' }),
    'expired',
  );
  assert.equal(
    resolveLockStatusFromAccess({ ...localDoodleEditableAccess, leaseStatus: 'unavailable' }),
    'expired',
  );
  assert.equal(
    resolveLockStatusFromAccess({ ...localDoodleEditableAccess, zineStatus: 'completed' }),
    'completed',
  );
});

test('lock loss and recovery change the current Page lock display together with Doodle access', () => {
  const initial = createLocalDoodleHistoryState();
  assert.equal(
    deriveCurrentPageLock(currentPage, editorMock.pages, initial.access),
    currentPage,
  );

  const lost = reduceLocalDoodleHistory(initial, {
    access: { ...localDoodleEditableAccess, lockStatus: 'other' },
    type: 'set-access',
  });
  const lostPage = deriveCurrentPageLock(currentPage, editorMock.pages, lost.access);
  const otherFixture = editorMock.pages.find((page) => page.lockStatus === 'other');

  assert.equal(lost.state, 'read-only');
  assert.equal(lostPage.lockStatus, 'other');
  assert.equal(lostPage.lockLabel, otherFixture.lockLabel);
  assert.equal(lostPage.readOnlyDescription, otherFixture.readOnlyDescription);
  assert.match(lostPage.lockAccessibilityLabel, /^Page 1。/);
  assert.doesNotMatch(lostPage.lockAccessibilityLabel, /あなたがlock中|Page 3/);
  // Another Page's member name and countdown are not evidence for this Page.
  assert.equal(lostPage.memberName, undefined);
  assert.equal(lostPage.remainingTimeLabel, undefined);

  const restored = reduceLocalDoodleHistory(lost, {
    access: localDoodleEditableAccess,
    type: 'set-access',
  });
  assert.equal(
    deriveCurrentPageLock(currentPage, editorMock.pages, restored.access).lockStatus,
    'mine',
  );
});

test('a lock status without fixture copy still renders a neutral read-only Page', () => {
  const derived = deriveCurrentPageLock(currentPage, [currentPage], {
    ...localDoodleEditableAccess,
    lockStatus: 'other',
  });

  assert.equal(derived.lockStatus, 'other');
  assert.doesNotMatch(
    `${derived.lockLabel}${derived.lockAccessibilityLabel}`,
    /あなたがlock中/,
  );
  assert.match(derived.lockAccessibilityLabel, /read-only/);
});
