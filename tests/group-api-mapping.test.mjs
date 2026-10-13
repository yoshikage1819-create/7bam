import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { createPageDoodleLayer } from '../src/doodle/strokeSchema.ts';
import {
  dataUriToJpegBytes,
  isUuid,
  mapApproveZineResult,
  mapGroupApproval,
  mapGroupMember,
  mapGroupPost,
  mapGroupSummary,
  mapGroupZine,
  mapGroupZinePage,
  mapPageLockResult,
  mapRows,
  mapSavePageResult,
  toGroupApiErrorCode,
} from '../src/group/groupApiMapping.ts';
import { createPageDecorationSnapshot } from '../src/stickers/stickerSchema.ts';

const id1 = '11111111-1111-4111-8111-111111111111';
const id2 = '22222222-2222-4222-8222-222222222222';
const id3 = '33333333-3333-4333-8333-333333333333';
const id4 = '44444444-4444-4444-8444-444444444444';

const emptyDecoration = {
  bundledStickerPlacements: [],
  doodleLayer: {
    schemaVersion: 1,
    coordinateSpace: 'page-normalized-top-left-v1',
    fixedPenVersion: 'beta-fixed-pen-v1',
    styleToken: 'doodle-fixed-pen-v1',
    strokes: [],
  },
};

// A 1x1 JPEG. Only the data-URI handling is under test, not image decoding.
const tinyJpegBase64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

function postRow(overrides = {}) {
  return {
    id: id1,
    group_id: id2,
    author_id: id3,
    kind: 'theme',
    group_local_date: '2026-10-10',
    object_path: `${id2}/${id1}`,
    created_at: '2026-10-10T01:02:03+00:00',
    ...overrides,
  };
}

function zineRow(overrides = {}) {
  return {
    id: id1,
    group_id: id2,
    title: 'First ZINE',
    status: 'editing',
    revision: 1,
    created_by: id3,
    created_at: '2026-10-10T01:02:03+00:00',
    completed_at: null,
    ...overrides,
  };
}

function pageRow(overrides = {}) {
  return {
    id: id1,
    zine_id: id2,
    position: 1,
    post_id: id3,
    decoration: emptyDecoration,
    revision: 1,
    lock_holder: null,
    lock_expires_at: null,
    ...overrides,
  };
}

test('isUuid accepts only lowercase canonical UUIDs', () => {
  assert.equal(isUuid(id1), true);
  assert.equal(isUuid('AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA'), false);
  assert.equal(isUuid('not-a-uuid'), false);
  assert.equal(isUuid(undefined), false);
});

test('mapGroupSummary and mapGroupMember validate rows', () => {
  assert.deepEqual(
    mapGroupSummary({ group_id: id1, name: 'friends', timezone: 'Asia/Tokyo' }),
    { id: id1, name: 'friends', timezone: 'Asia/Tokyo' },
  );
  assert.equal(mapGroupSummary({ group_id: 'x', name: 'a', timezone: 'UTC' }), undefined);
  assert.equal(mapGroupSummary({ group_id: id1, timezone: 'UTC' }), undefined);
  assert.equal(mapGroupSummary(null), undefined);

  assert.deepEqual(mapGroupMember({ member_id: id1, display_name: 'mio' }), {
    displayName: 'mio',
    memberId: id1,
  });
  assert.equal(mapGroupMember({ member_id: id1, display_name: 3 }), undefined);
  assert.equal(mapGroupMember({ member_id: 'x', display_name: 'a' }), undefined);
});

test('mapGroupPost validates kind, ids, and date', () => {
  assert.deepEqual(mapGroupPost(postRow()), {
    id: id1,
    groupId: id2,
    authorId: id3,
    kind: 'theme',
    localDate: '2026-10-10',
    objectPath: `${id2}/${id1}`,
    createdAt: '2026-10-10T01:02:03+00:00',
    themeSlot: 1,
  });
  assert.equal(mapGroupPost(postRow({ theme_slot: 3 })).themeSlot, 3);
  assert.equal(mapGroupPost(postRow({ theme_slot: 9 })).themeSlot, 1);
  assert.equal('themeSlot' in mapGroupPost(postRow({ kind: 'other', theme_slot: null })), false);
  assert.equal(mapGroupPost(postRow({ caption: 'ひとこと' })).caption, 'ひとこと');
  assert.equal('caption' in mapGroupPost(postRow({ caption: '   ' })), false);
  assert.equal('caption' in mapGroupPost(postRow({ caption: 'あ'.repeat(81) })), false);
  assert.equal(mapGroupPost(postRow({ kind: 'public' })), undefined);
  assert.equal(mapGroupPost(postRow({ id: 'bad' })), undefined);
  assert.equal(mapGroupPost(postRow({ group_local_date: '10/10/2026' })), undefined);
  assert.equal(mapGroupPost(postRow({ object_path: '' })), undefined);
  const { author_id: _omitted, ...missing } = postRow();
  assert.equal(mapGroupPost(missing), undefined);
});

test('mapGroupZine validates status and revision and keeps completedAt optional', () => {
  const editing = mapGroupZine(zineRow());
  assert.equal(editing.status, 'editing');
  assert.equal('completedAt' in editing, false);

  const completed = mapGroupZine(
    zineRow({ status: 'completed', completed_at: '2026-10-10T02:00:00+00:00' }),
  );
  assert.equal(completed.completedAt, '2026-10-10T02:00:00+00:00');

  assert.equal(mapGroupZine(zineRow({ status: 'public' })), undefined);
  assert.equal(mapGroupZine(zineRow({ revision: '1' })), undefined);
  assert.equal(mapGroupZine(zineRow({ revision: 0 })), undefined);
  assert.equal(mapGroupZine(zineRow({ created_by: 'x' })), undefined);
  assert.equal(mapGroupZine(zineRow({ title: '' })), undefined);
});

test('mapGroupZinePage rebuilds decoration and drops pages with an invalid one', () => {
  const page = mapGroupZinePage(
    pageRow({ lock_holder: id4, lock_expires_at: '2026-10-10T01:03:03+00:00' }),
  );
  assert.equal(page.position, 1);
  assert.equal(page.lockHolder, id4);
  assert.deepEqual(page.decoration, emptyDecoration);

  const unlocked = mapGroupZinePage(pageRow());
  assert.equal('lockHolder' in unlocked, false);

  const badDecoration = {
    ...emptyDecoration,
    doodleLayer: { ...emptyDecoration.doodleLayer, styleToken: 'other' },
  };
  assert.equal(mapGroupZinePage(pageRow({ decoration: badDecoration })), undefined);
  assert.equal(mapGroupZinePage(pageRow({ decoration: null })), undefined);
  assert.equal(mapGroupZinePage(pageRow({ decoration: [] })), undefined);
  assert.equal(mapGroupZinePage(pageRow({ position: 0 })), undefined);
  assert.equal(mapGroupZinePage(pageRow({ post_id: 'x' })), undefined);

  const rows = [
    pageRow(),
    pageRow({ id: id4, decoration: badDecoration }),
    pageRow({ id: id3 }),
  ];
  assert.deepEqual(
    mapRows(rows, mapGroupZinePage).map((mapped) => mapped.id),
    [id1, id3],
  );
});

test('mapGroupZinePage keeps a valid stroke through the round trip', () => {
  const decoration = createPageDecorationSnapshot({
    doodleLayer: createPageDoodleLayer([
      {
        createdOrder: 0,
        points: [
          { order: 0, x: 0.1, y: 0.2 },
          { order: 1, x: 0.4, y: 0.5 },
        ],
        strokeId: 'local-doodle-stroke-test-0',
      },
    ]),
  });
  const mapped = mapGroupZinePage(pageRow({ decoration: structuredClone(decoration) }));
  assert.deepEqual(mapped.decoration, decoration);
});

test('mapRows tolerates non-arrays and drops invalid rows', () => {
  assert.deepEqual(mapRows(null, mapGroupMember), []);
  assert.deepEqual(
    mapRows(
      [
        { member_id: id1, display_name: 'a' },
        { member_id: 'bad', display_name: 'b' },
        'junk',
      ],
      mapGroupMember,
    ),
    [{ displayName: 'a', memberId: id1 }],
  );
});

test('mapGroupApproval validates rows', () => {
  assert.deepEqual(mapGroupApproval({ member_id: id1, zine_revision: 3 }), {
    memberId: id1,
    zineRevision: 3,
  });
  assert.equal(mapGroupApproval({ member_id: id1, zine_revision: 'x' }), undefined);
  assert.equal(mapGroupApproval({ member_id: 'x', zine_revision: 1 }), undefined);
});

test('mapPageLockResult validates the acquire_page_lock payload', () => {
  const acquired = mapPageLockResult({
    acquired: true,
    zineStatus: 'editing',
    revision: 2,
    decoration: emptyDecoration,
    lockHolder: id1,
    lockExpiresAt: '2026-10-10T01:03:03+00:00',
  });
  assert.equal(acquired.acquired, true);
  assert.equal(acquired.lockHolder, id1);

  const completed = mapPageLockResult({
    acquired: false,
    zineStatus: 'completed',
    revision: 2,
    decoration: emptyDecoration,
    lockHolder: null,
    lockExpiresAt: null,
  });
  assert.equal(completed.zineStatus, 'completed');
  assert.equal('lockHolder' in completed, false);

  const base = {
    acquired: true,
    zineStatus: 'editing',
    revision: 1,
    decoration: emptyDecoration,
  };
  assert.equal(mapPageLockResult({ ...base, zineStatus: 'public' }), undefined);
  assert.equal(mapPageLockResult({ ...base, acquired: 'yes' }), undefined);
  assert.equal(mapPageLockResult({ ...base, decoration: {} }), undefined);
  assert.equal(mapPageLockResult({ ...base, lockHolder: 'x' }), undefined);
  assert.equal(mapPageLockResult([]), undefined);
});

test('mapSavePageResult requires saved and reason to agree', () => {
  assert.deepEqual(mapSavePageResult({ saved: true, reason: null, revision: 2 }), {
    revision: 2,
    saved: true,
  });
  assert.deepEqual(
    mapSavePageResult({ saved: false, reason: 'lock-lost', revision: 2 }),
    { reason: 'lock-lost', revision: 2, saved: false },
  );
  assert.equal(mapSavePageResult({ saved: false, reason: null, revision: 2 }), undefined);
  assert.equal(
    mapSavePageResult({ saved: true, reason: 'completed', revision: 2 }),
    undefined,
  );
  assert.equal(
    mapSavePageResult({ saved: false, reason: 'weird', revision: 2 }),
    undefined,
  );
  assert.equal(mapSavePageResult({ saved: true, reason: null }), undefined);
});

test('mapApproveZineResult validates status, reason, and counts', () => {
  assert.deepEqual(
    mapApproveZineResult({ status: 'editing', reason: null, approved: 1, required: 2 }),
    { approved: 1, required: 2, status: 'editing' },
  );
  assert.deepEqual(
    mapApproveZineResult({
      status: 'editing',
      reason: 'editing-in-progress',
      approved: 0,
      required: 2,
    }),
    { approved: 0, reason: 'editing-in-progress', required: 2, status: 'editing' },
  );
  assert.equal(
    mapApproveZineResult({ status: 'public', reason: null, approved: 1, required: 2 }),
    undefined,
  );
  assert.equal(
    mapApproveZineResult({ status: 'editing', reason: 'x', approved: 1, required: 2 }),
    undefined,
  );
  assert.equal(
    mapApproveZineResult({ status: 'editing', reason: null, approved: -1, required: 2 }),
    undefined,
  );
  assert.equal(mapApproveZineResult(null), undefined);
});

test('toGroupApiErrorCode maps raised messages, network failures, and the rest', () => {
  for (const message of ['NOT_FOUND', 'INVALID_INPUT', 'LIMIT_REACHED']) {
    assert.equal(toGroupApiErrorCode({ code: 'P0001', message }), message);
  }
  assert.equal(toGroupApiErrorCode(new TypeError('Failed to fetch')), 'NETWORK');
  assert.equal(toGroupApiErrorCode({ message: 'Network request failed' }), 'NETWORK');
  assert.equal(toGroupApiErrorCode({ message: 'x', status: 0 }), 'NETWORK');
  assert.equal(
    toGroupApiErrorCode({ code: '42501', message: 'permission denied' }),
    'UNKNOWN',
  );
  assert.equal(toGroupApiErrorCode({ message: 'NOT_FOUND: secret detail' }), 'UNKNOWN');
  assert.equal(toGroupApiErrorCode(new Error('boom')), 'UNKNOWN');
  assert.equal(toGroupApiErrorCode(undefined), 'UNKNOWN');
  assert.equal(toGroupApiErrorCode('NOT_FOUND'), 'UNKNOWN');
});

test('dataUriToJpegBytes accepts a JPEG data URI and rejects everything else', () => {
  const bytes = dataUriToJpegBytes(`data:image/jpeg;base64,${tinyJpegBase64}`);
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual([...bytes.slice(0, 3)], [0xff, 0xd8, 0xff]);

  assert.equal(dataUriToJpegBytes(`data:image/png;base64,${tinyJpegBase64}`), undefined);
  assert.equal(dataUriToJpegBytes('data:image/jpeg;base64,'), undefined);
  assert.equal(dataUriToJpegBytes('data:image/jpeg;base64,@@@@'), undefined);
  assert.equal(dataUriToJpegBytes('data:image/jpeg;base64,abc'), undefined);
  assert.equal(dataUriToJpegBytes('garbage'), undefined);
  assert.equal(dataUriToJpegBytes(undefined), undefined);

  const exactly = Buffer.alloc(1_000_000).toString('base64');
  assert.equal(
    dataUriToJpegBytes(`data:image/jpeg;base64,${exactly}`)?.length,
    1_000_000,
  );
  const oversize = Buffer.alloc(1_000_001).toString('base64');
  assert.equal(dataUriToJpegBytes(`data:image/jpeg;base64,${oversize}`), undefined);
});

test('group API sources hold no secret key and no hard-coded project URL', async () => {
  const sources = await Promise.all([
    readFile('src/group/groupApi.ts', 'utf8'),
    readFile('src/group/groupApiMapping.ts', 'utf8'),
  ]);
  for (const source of sources) {
    assert.doesNotMatch(source, /service_role/);
    assert.doesNotMatch(source, /sb_secret/);
    assert.doesNotMatch(source, /supabase\.co/);
  }
});

test('a project that is not set up yet is reported as not configured, not as a network failure', () => {
  for (const code of ['anonymous_provider_disabled', 'PGRST202', 'PGRST205', '42P01', '42883']) {
    assert.equal(toGroupApiErrorCode({ code, message: 'whatever', status: 404 }), 'NOT_CONFIGURED');
  }
  assert.equal(toGroupApiErrorCode({ code: 'P0001', message: 'NOT_FOUND' }), 'NOT_FOUND');
  assert.equal(toGroupApiErrorCode({ code: 'other', message: 'x' }), 'UNKNOWN');
});

test('a Member row carries an icon path only when it has the bucket path shape', () => {
  const memberId = '7b000000-0000-4000-8000-000000000001';
  const path = '7b000000-0000-4000-8000-0000000000aa/7b000000-0000-4000-8000-0000000000bb';
  const row = { display_name: 'ゆい', member_id: memberId };
  assert.deepEqual(mapGroupMember(row), { displayName: 'ゆい', memberId });
  assert.deepEqual(mapGroupMember({ ...row, avatar_path: null }), { displayName: 'ゆい', memberId });
  assert.deepEqual(mapGroupMember({ ...row, avatar_path: path }), {
    avatarPath: path,
    displayName: 'ゆい',
    memberId,
  });
  for (const bad of ['', 'x/y', `${path}/more`, 'https://example.invalid/a.jpg', 42]) {
    assert.deepEqual(mapGroupMember({ ...row, avatar_path: bad }), { displayName: 'ゆい', memberId });
  }
});

test('the Group clock and notifications are read strictly', async () => {
  const { mapGroupClock, mapGroupNotification } = await import('../src/group/groupApiMapping.ts');
  assert.deepEqual(mapGroupClock({ local_date: '2026-10-13', slot: 2 }), { slot: 2, today: '2026-10-13' });
  assert.equal(mapGroupClock({ local_date: '2026-10-13', slot: 4 }), undefined);
  assert.equal(mapGroupClock({ local_date: 'today', slot: 1 }), undefined);

  const id = '7b000000-0000-4000-8000-000000000001';
  const row = {
    actor_name: 'ゆい',
    created_at: '2026-10-13T01:02:03+00:00',
    group_id: id,
    group_name: '放課後クラブ',
    id,
    kind: 'post',
    post_id: id,
    read: false,
    zine_id: null,
    zine_title: null,
  };
  assert.deepEqual(mapGroupNotification(row), {
    actorName: 'ゆい',
    createdAt: '2026-10-13T01:02:03+00:00',
    groupId: id,
    groupName: '放課後クラブ',
    id,
    kind: 'post',
    postId: id,
    read: false,
  });
  assert.equal(mapGroupNotification({ ...row, kind: 'like' }), undefined);
  assert.equal(mapGroupNotification({ ...row, read: 'no' }), undefined);
  assert.equal(mapGroupNotification({ ...row, group_name: '' }), undefined);
});

test('sign-in failures are told apart from a project that is not set up', () => {
  assert.equal(toGroupApiErrorCode({ code: 'otp_expired', message: 'x' }), 'INVALID_INPUT');
  assert.equal(toGroupApiErrorCode({ code: 'over_email_send_rate_limit', message: 'x' }), 'LIMIT_REACHED');
  assert.equal(toGroupApiErrorCode({ code: 'email_address_not_authorized', message: 'x' }), 'NOT_CONFIGURED');
});

test('Group icons, profiles and reactions are read only when well formed', async () => {
  const { mapGroupProfile, mapGroupSummary, mapPostReaction } = await import('../src/group/groupApiMapping.ts');
  const { reactionEmojis } = await import('../src/group/groupReactions.ts');
  const group = '7b000000-0000-4000-8000-000000000001';
  const other = '7b000000-0000-4000-8000-000000000002';
  const base = { group_id: group, name: 'なかま', timezone: 'Asia/Tokyo' };
  assert.deepEqual(mapGroupSummary({ ...base, icon_path: `${group}/${other}` }), {
    iconPath: `${group}/${other}`,
    id: group,
    name: 'なかま',
    timezone: 'Asia/Tokyo',
  });
  assert.equal(mapGroupSummary({ ...base, icon_path: null }).iconPath, undefined);
  assert.equal(mapGroupSummary({ ...base, icon_path: '../x' }).iconPath, undefined);

  assert.deepEqual(mapGroupProfile({ avatar_path: null, display_name: 'あ' }), { displayName: 'あ' });
  assert.deepEqual(mapGroupProfile({ avatar_path: `${group}/${other}`, display_name: 'あ' }), {
    avatarPath: `${group}/${other}`,
    displayName: 'あ',
  });
  assert.equal(mapGroupProfile({ display_name: '' }), undefined);
  assert.equal(mapGroupProfile(null), undefined);

  assert.deepEqual(mapPostReaction({ emoji: reactionEmojis[0], member_id: group, post_id: other }), {
    emoji: reactionEmojis[0],
    memberId: group,
    postId: other,
  });
  assert.equal(mapPostReaction({ emoji: 'x', member_id: group, post_id: other }), undefined);
  assert.equal(mapPostReaction({ emoji: reactionEmojis[0], member_id: 'no', post_id: other }), undefined);
});

test('reactions of a post are listed by Member, without counting', async () => {
  const { ownReactionOf, reactionsOfPost, reactionEmojis } = await import('../src/group/groupReactions.ts');
  const members = [{ memberId: 'a' }, { memberId: 'b' }, { memberId: 'c' }];
  const reactions = [
    { emoji: reactionEmojis[1], memberId: 'c', postId: 'p' },
    { emoji: reactionEmojis[0], memberId: 'a', postId: 'p' },
    { emoji: reactionEmojis[2], memberId: 'b', postId: 'q' },
    { emoji: reactionEmojis[3], memberId: 'gone', postId: 'p' },
  ];
  assert.deepEqual(reactionsOfPost(reactions, members, 'p'), [
    { emoji: reactionEmojis[0], member: members[0] },
    { emoji: reactionEmojis[1], member: members[2] },
  ]);
  assert.deepEqual(reactionsOfPost(reactions, members, 'none'), []);
  assert.equal(ownReactionOf(reactions, 'p', 'a'), reactionEmojis[0]);
  assert.equal(ownReactionOf(reactions, 'q', 'a'), undefined);
});
