import assert from 'node:assert/strict';
import test from 'node:test';

import { GroupApiError } from '../src/group/groupApi.ts';
import {
  fakeCurrentUserId,
  fakeGroupId,
  createFakeGroupApi,
  getFakeGroupApi,
} from '../src/group/groupApiFake.ts';
import {
  mapGroupApproval,
  mapGroupMember,
  mapGroupPost,
  mapGroupSummary,
  mapGroupZine,
  mapGroupZinePage,
  mapPageLockResult,
  mapPostReaction,
  mapSavePageResult,
} from '../src/group/groupApiMapping.ts';
import { reactionEmojis } from '../src/group/groupReactions.ts';
import {
  createLocalBundledStickerPlacementId,
  createPageDecorationSnapshot,
} from '../src/stickers/stickerSchema.ts';

const startMs = Date.parse('2026-10-10T03:00:00Z');
const unknownId = '99999999-9999-4999-8999-999999999999';

function setup(overrides = {}) {
  const clock = { ms: startMs };
  const api = createFakeGroupApi({
    autoApproveMs: 5,
    delayMs: 0,
    now: () => clock.ms,
    ...overrides,
  });
  return { api, clock };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function findEditingZine(api) {
  const zines = await api.listZines(fakeGroupId);
  const zine = zines.find((candidate) => candidate.status === 'editing');
  assert.ok(zine);
  return { pages: await api.listZinePages(zine.id), zine };
}

function jpegDataUri() {
  return `data:image/jpeg;base64,${btoa('fake-jpeg-bytes!')}`;
}

async function assertCode(promise, code) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof GroupApiError);
    assert.equal(error.code, code);
    return true;
  });
}

test('seeded data is non-empty and passes the server result shapes', async () => {
  const { api } = setup();
  assert.deepEqual(await api.ensureSession(), { memberId: fakeCurrentUserId });

  const groups = await api.listGroups();
  assert.equal(groups.length, 1);
  assert.equal(groups[0].name, '放課後クラブ');
  assert.deepEqual(mapGroupSummary({ group_id: groups[0].id, ...groups[0] }), groups[0]);

  const members = await api.listMembers(fakeGroupId);
  assert.deepEqual(
    members.map((member) => member.displayName),
    ['ken', 'yui', 'souta', 'mio'],
  );
  for (const member of members) {
    assert.ok(mapGroupMember({ member_id: member.memberId, display_name: member.displayName }));
  }

  const today = await api.getToday(fakeGroupId);
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(today, '2026-10-10');

  const posts = await api.listPosts(fakeGroupId);
  assert.ok(posts.length > 0);
  for (const post of posts) {
    assert.ok(
      mapGroupPost({
        author_id: post.authorId,
        created_at: post.createdAt,
        group_id: post.groupId,
        group_local_date: post.localDate,
        id: post.id,
        kind: post.kind,
        object_path: post.objectPath,
      }),
    );
  }
  const todays = posts.filter((post) => post.localDate === today);
  assert.equal(todays.length, 2);
  assert.ok(todays.every((post) => post.kind === 'theme' && post.authorId !== fakeCurrentUserId));
  assert.ok(posts.some((post) => post.localDate < today && post.authorId === fakeCurrentUserId));

  const zines = await api.listZines(fakeGroupId);
  assert.deepEqual(zines.map((zine) => zine.status).sort(), ['completed', 'editing']);
  for (const zine of zines) {
    assert.ok(
      mapGroupZine({
        completed_at: zine.completedAt,
        created_at: zine.createdAt,
        created_by: zine.createdBy,
        group_id: zine.groupId,
        id: zine.id,
        revision: zine.revision,
        status: zine.status,
        title: zine.title,
      }),
    );
    const pages = await api.listZinePages(zine.id);
    assert.equal(pages.length, zine.status === 'editing' ? 3 : 2);
    for (const page of pages) {
      assert.ok(
        mapGroupZinePage({
          decoration: page.decoration,
          id: page.id,
          lock_expires_at: page.lockExpiresAt,
          lock_holder: page.lockHolder,
          position: page.position,
          post_id: page.postId,
          revision: page.revision,
          zine_id: page.zineId,
        }),
      );
      assert.ok(posts.some((post) => post.id === page.postId));
    }
    for (const approval of await api.listApprovals(zine.id)) {
      assert.ok(mapGroupApproval({ member_id: approval.memberId, zine_revision: approval.zineRevision }));
    }
  }

  const { pages, zine } = await findEditingZine(api);
  assert.equal(pages.filter((page) => page.lockHolder).length, 1);
  assert.notEqual(pages.find((page) => page.lockHolder).lockHolder, fakeCurrentUserId);
  assert.equal((await api.listApprovals(zine.id)).length, 1);

  const completed = zines.find((candidate) => candidate.status === 'completed');
  assert.equal((await api.listApprovals(completed.id)).length, 4);
  const completedPages = await api.listZinePages(completed.id);
  assert.ok(completedPages.some((page) => page.decoration.bundledStickerPlacements.length > 0));
});

test('seeded photos come from the injected generator, with a fallback', async () => {
  const seen = [];
  const { api } = setup({
    createPhoto: (seed) => {
      seen.push(seed);
      return seed % 2 === 0 ? undefined : `data:image/jpeg;base64,seed${seed}`;
    },
  });
  const posts = await api.listPosts(fakeGroupId);
  assert.deepEqual(seen, []);
  const urls = await api.getPhotoUrls(posts.map((post) => post.objectPath));
  assert.equal(Object.keys(urls).length, posts.length);
  assert.ok(Object.values(urls).every((url) => url.startsWith('data:image/')));
  assert.ok(Object.values(urls).some((url) => url.startsWith('data:image/png')));
  const before = seen.length;
  await api.getPhotoUrls(posts.map((post) => post.objectPath));
  assert.equal(seen.length, before);
  assert.deepEqual(await api.getPhotoUrls([`${fakeGroupId}/${unknownId}`]), {});
});

test('the first post of the day is Theme and the second is Other', async () => {
  const { api } = setup();
  const uri = jpegDataUri();
  const first = await api.uploadPost(fakeGroupId, uri);
  const second = await api.uploadPost(fakeGroupId, uri);
  assert.equal(first.kind, 'theme');
  assert.equal(second.kind, 'other');
  assert.equal(first.authorId, fakeCurrentUserId);
  assert.equal(first.localDate, '2026-10-10');
  assert.equal(first.objectPath, `${fakeGroupId}/${first.id}`);
  assert.deepEqual(await api.getPhotoUrls([first.objectPath]), { [first.objectPath]: uri });

  // Re-sending the same post id returns the existing post.
  assert.deepEqual(await api.uploadPost(fakeGroupId, uri, first.id), first);
  assert.equal((await api.listPosts(fakeGroupId)).filter((post) => post.authorId === fakeCurrentUserId && post.localDate === '2026-10-10').length, 2);

  await assertCode(api.uploadPost(fakeGroupId, 'not a data uri'), 'INVALID_INPUT');
  await assertCode(api.uploadPost(unknownId, uri), 'NOT_FOUND');
});

test('a post limit of 10 per day raises LIMIT_REACHED', async () => {
  const { api } = setup();
  for (let index = 0; index < 10; index += 1) {
    await api.uploadPost(fakeGroupId, jpegDataUri());
  }
  await assertCode(api.uploadPost(fakeGroupId, jpegDataUri()), 'LIMIT_REACHED');
});

test('create_zine validates input and starts every page empty', async () => {
  const { api } = setup();
  const posts = await api.listPosts(fakeGroupId);
  const ids = posts.slice(0, 3).map((post) => post.id);

  const zineId = await api.createZine(fakeGroupId, '  新しい  ZINE ', ids);
  const created = (await api.listZines(fakeGroupId)).find((zine) => zine.id === zineId);
  assert.equal(created.title, '新しい ZINE');
  assert.equal(created.status, 'editing');
  assert.equal(created.revision, 1);
  const pages = await api.listZinePages(zineId);
  assert.deepEqual(pages.map((page) => page.postId), ids);
  assert.ok(pages.every((page) => page.revision === 1 && page.decoration.bundledStickerPlacements.length === 0));

  await assertCode(api.createZine(fakeGroupId, '', ids), 'INVALID_INPUT');
  await assertCode(api.createZine(fakeGroupId, 'x', []), 'INVALID_INPUT');
  await assertCode(api.createZine(fakeGroupId, 'x', [ids[0], ids[0]]), 'INVALID_INPUT');
  await assertCode(api.createZine(fakeGroupId, 'x', [unknownId]), 'NOT_FOUND');
  await assertCode(api.createZine(unknownId, 'x', ids), 'NOT_FOUND');
});

test('a lock held by another Member is refused and an own lock is acquired', async () => {
  const { api, clock } = setup();
  const { pages } = await findEditingZine(api);
  const locked = pages.find((page) => page.lockHolder);
  const free = pages.find((page) => !page.lockHolder);

  const refused = await api.acquirePageLock(locked.id);
  assert.equal(refused.acquired, false);
  assert.equal(refused.lockHolder, locked.lockHolder);
  assert.equal(refused.zineStatus, 'editing');
  assert.ok(mapPageLockResult(refused));

  const own = await api.acquirePageLock(free.id);
  assert.equal(own.acquired, true);
  assert.equal(own.lockHolder, fakeCurrentUserId);
  assert.equal(Date.parse(own.lockExpiresAt), clock.ms + 60_000);
  assert.equal(own.revision, free.revision);

  // Renewing as the holder extends the lease.
  clock.ms += 30_000;
  const renewed = await api.acquirePageLock(free.id);
  assert.equal(renewed.acquired, true);
  assert.equal(Date.parse(renewed.lockExpiresAt), clock.ms + 60_000);

  // The other Member's lease ends 40s after the start; then it can be taken.
  const takenOver = await api.acquirePageLock(locked.id);
  assert.equal(takenOver.acquired, false);
  clock.ms += 15_000;
  const afterExpiry = await api.acquirePageLock(locked.id);
  assert.equal(afterExpiry.acquired, true);
  assert.equal(afterExpiry.lockHolder, fakeCurrentUserId);

  await api.releasePageLock(free.id);
  const released = (await api.listZinePages(free.zineId)).find((page) => page.id === free.id);
  assert.equal(released.lockHolder, undefined);
  assert.equal(released.lockExpiresAt, undefined);
  await api.releasePageLock(unknownId);
});

test('save with a stale revision is refused; the right revision bumps both revisions and clears approvals', async () => {
  const { api } = setup();
  const { pages, zine } = await findEditingZine(api);
  const free = pages.find((page) => !page.lockHolder);
  const placementId = createLocalBundledStickerPlacementId('test', 0);
  const decoration = createPageDecorationSnapshot({
    bundledStickerPlacements: [
      {
        placementId,
        rotationDegrees: 0,
        scale: 1,
        stickerId: 'bundled-provisional-heart-v1',
        x: 0.5,
        y: 0.5,
        zOrder: 0,
      },
    ],
  });

  // A Page another Member holds cannot be saved.
  const held = pages.find((page) => page.lockHolder);
  const noLock = await api.savePage(held.id, held.revision, decoration);
  assert.deepEqual(noLock, { reason: 'lock-lost', revision: held.revision, saved: false });
  assert.ok(mapSavePageResult(noLock));

  await api.acquirePageLock(free.id);
  const stale = await api.savePage(free.id, free.revision + 1, decoration);
  assert.deepEqual(stale, { reason: 'stale-revision', revision: free.revision, saved: false });

  assert.equal((await api.listApprovals(zine.id)).length, 1);
  const saved = await api.savePage(free.id, free.revision, decoration);
  assert.deepEqual(saved, { revision: free.revision + 1, saved: true });
  assert.ok(mapSavePageResult(saved));

  const page = (await api.listZinePages(zine.id)).find((candidate) => candidate.id === free.id);
  assert.equal(page.revision, free.revision + 1);
  assert.deepEqual(page.decoration, decoration);
  const updatedZine = (await api.listZines(fakeGroupId)).find((candidate) => candidate.id === zine.id);
  assert.equal(updatedZine.revision, zine.revision + 1);
  assert.deepEqual(await api.listApprovals(zine.id), []);

  await assertCode(api.savePage(free.id, page.revision, { nope: true }), 'INVALID_INPUT');
  await assertCode(api.savePage(unknownId, 1, decoration), 'NOT_FOUND');
});

test('an own lock that expired without a takeover can still save', async () => {
  const { api, clock } = setup();
  const { pages } = await findEditingZine(api);
  const free = pages.find((page) => !page.lockHolder);
  await api.acquirePageLock(free.id);
  clock.ms += 61_000;
  const result = await api.savePage(free.id, free.revision, createPageDecorationSnapshot());
  assert.equal(result.saved, true);
});

test('approval by every Member completes the ZINE', async () => {
  const { api } = setup();
  const { zine } = await findEditingZine(api);

  // Another Member holding a Page lock does not block an approval.
  assert.deepEqual(await api.approveZine(zine.id, zine.revision + 1), {
    approved: 1,
    reason: 'stale-revision',
    required: 4,
    status: 'editing',
  });

  const approved = await api.approveZine(zine.id, zine.revision);
  assert.deepEqual(approved, { approved: 2, required: 4, status: 'editing' });

  // The other Members approve a moment later.
  await sleep(40);
  const after = (await api.listZines(fakeGroupId)).find((candidate) => candidate.id === zine.id);
  assert.equal(after.status, 'completed');
  assert.equal(typeof after.completedAt, 'string');
  const approvals = await api.listApprovals(zine.id);
  assert.equal(approvals.length, 4);
  assert.ok(approvals.every((approval) => approval.zineRevision === zine.revision));
  assert.ok((await api.listZinePages(zine.id)).every((page) => page.lockHolder === undefined));

  assert.deepEqual(await api.approveZine(zine.id, zine.revision), {
    approved: 4,
    reason: 'completed',
    required: 4,
    status: 'completed',
  });
  const locked = await api.acquirePageLock((await api.listZinePages(zine.id))[0].id);
  assert.equal(locked.acquired, false);
  assert.equal(locked.zineStatus, 'completed');
});

test('a save during the auto-approval wait drops the pending approvals', async () => {
  const { api, clock } = setup({ autoApproveMs: 30 });
  const { pages, zine } = await findEditingZine(api);
  clock.ms += 41_000;
  await api.approveZine(zine.id, zine.revision);
  const free = pages.find((page) => !page.lockHolder);
  await api.acquirePageLock(free.id);
  await api.savePage(free.id, free.revision, createPageDecorationSnapshot());
  await sleep(80);
  const after = (await api.listZines(fakeGroupId)).find((candidate) => candidate.id === zine.id);
  assert.equal(after.status, 'editing');
  assert.deepEqual(await api.listApprovals(zine.id), []);
});

test('unknown ids raise NOT_FOUND, and lists of unknown groups are empty', async () => {
  const { api } = setup();
  await assertCode(api.getToday(unknownId), 'NOT_FOUND');
  await assertCode(api.createInvite(unknownId), 'NOT_FOUND');
  await assertCode(api.acquirePageLock(unknownId), 'NOT_FOUND');
  await assertCode(api.savePage(unknownId, 1, createPageDecorationSnapshot()), 'NOT_FOUND');
  await assertCode(api.approveZine(unknownId, 1), 'NOT_FOUND');
  assert.deepEqual(await api.listMembers(unknownId), []);
  assert.deepEqual(await api.listPosts(unknownId), []);
  assert.deepEqual(await api.listZines(unknownId), []);
  assert.deepEqual(await api.listZinePages(unknownId), []);
  assert.deepEqual(await api.listApprovals(unknownId), []);
});

test('invites: create returns a 64-hex token and claim follows the preview rules', async () => {
  const { api } = setup();
  const token = await api.createInvite(fakeGroupId);
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.notEqual(token, await api.createInvite(fakeGroupId));

  assert.equal(await api.claimInvite(token, 'あなた'), fakeGroupId);
  assert.equal(await api.claimInvite('a1b2c3d4'.repeat(8), 'あなた'), fakeGroupId);
  await assertCode(api.claimInvite('0'.repeat(64), 'あなた'), 'NOT_FOUND');
  await assertCode(api.claimInvite('short', 'あなた'), 'NOT_FOUND');
  await assertCode(api.claimInvite(token, '  '), 'INVALID_INPUT');

  for (let index = 0; index < 18; index += 1) await api.createInvite(fakeGroupId);
  await assertCode(api.createInvite(fakeGroupId), 'LIMIT_REACHED');
});

test('createGroup adds a Group with the current user as its only Member', async () => {
  const { api } = setup();
  const groupId = await api.createGroup({
    displayName: ' ひろ ',
    name: '新しいグループ',
    timezone: 'Asia/Tokyo',
  });
  assert.equal((await api.listGroups()).length, 2);
  // The person already has a profile, so the new Group shows that name.
  const { displayName } = await api.getProfile();
  assert.notEqual(displayName, 'ひろ');
  assert.deepEqual(await api.listMembers(groupId), [{ displayName, memberId: fakeCurrentUserId }]);
  assert.equal(await api.getToday(groupId), '2026-10-10');
  await assertCode(
    api.createGroup({ displayName: 'a', name: 'b', timezone: 'Not/AZone' }),
    'INVALID_INPUT',
  );
  await assertCode(
    api.createGroup({ displayName: '', name: 'b', timezone: 'Asia/Tokyo' }),
    'INVALID_INPUT',
  );
});

test('getFakeGroupApi is a singleton', () => {
  assert.equal(getFakeGroupApi(), getFakeGroupApi());
});

test('creating a ZINE again with the same id returns the same ZINE', async () => {
  const { api } = setup();
  const posts = await api.listPosts(fakeGroupId);
  const zineId = '7b000000-0000-4000-8000-00000000abcd';
  const first = await api.createZine(fakeGroupId, 'もういちど', [posts[0].id], zineId);
  const again = await api.createZine(fakeGroupId, 'もういちど', [posts[0].id], zineId);
  assert.equal(first, zineId);
  assert.equal(again, zineId);
  const zines = await api.listZines(fakeGroupId);
  assert.equal(zines.filter((zine) => zine.id === zineId).length, 1);
  assert.equal((await api.listZinePages(zineId)).length, 1);
});

test('an empty preview starts with no Group and can create one', async () => {
  const api = createFakeGroupApi({ delayMs: 0, startEmpty: true });
  assert.deepEqual(await api.listGroups(), []);
  const groupId = await api.createGroup({ displayName: 'あ', name: 'はじめて', timezone: 'Asia/Tokyo' });
  assert.equal((await api.listGroups()).length, 1);
  assert.equal((await api.listMembers(groupId)).length, 1);
  assert.deepEqual(await api.listPosts(groupId), []);
});

test('a Member sets their own icon; a post photo cannot become an icon', async () => {
  const { api } = setup();
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
  const avatarId = '7b000000-0000-4000-8000-00000000a001';
  const othersIcons = (members) =>
    members.filter((member) => member.memberId !== fakeCurrentUserId).map((member) => member.avatarPath);
  const before = othersIcons(await api.listMembers(fakeGroupId));
  const path = await api.setAvatar(fakeGroupId, jpeg, avatarId);
  assert.equal(path, `${fakeGroupId}/${avatarId}`);
  const members = await api.listMembers(fakeGroupId);
  assert.equal(members.find((member) => member.memberId === fakeCurrentUserId).avatarPath, path);
  // The others keep the icons they had.
  assert.deepEqual(othersIcons(members), before);
  assert.equal(typeof (await api.getPhotoUrls([path]))[path], 'string');

  const post = await api.uploadPost(fakeGroupId, jpeg);
  await assertCode(api.setAvatar(fakeGroupId, jpeg, post.id), 'INVALID_INPUT');
  await assertCode(api.setAvatar('7b000000-0000-4000-8000-00000000ffff', jpeg), 'NOT_FOUND');
  await assertCode(api.setAvatar(fakeGroupId, 'not an image'), 'INVALID_INPUT');
});

test('a Member takes back their own post; a post in a ZINE or by someone else stays', async () => {
  const { api } = setup();
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
  const mine = await api.uploadPost(fakeGroupId, jpeg);
  assert.equal(mine.kind, 'theme');
  await api.removePost(mine.id);
  assert.ok(!(await api.listPosts(fakeGroupId)).some((post) => post.id === mine.id));
  await api.removePost(mine.id);
  // The Theme slot of the day is free again.
  assert.equal((await api.uploadPost(fakeGroupId, jpeg)).kind, 'theme');

  const posts = await api.listPosts(fakeGroupId);
  const others = posts.find((post) => post.authorId !== fakeCurrentUserId);
  await assertCode(api.removePost(others.id), 'NOT_FOUND');
  await assertCode(api.removePost('7b000000-0000-4000-8000-00000000dead'), 'NOT_FOUND');

  const own = posts.find((post) => post.authorId === fakeCurrentUserId);
  await api.createZine(fakeGroupId, 'つかう', [own.id]);
  await assertCode(api.removePost(own.id), 'INVALID_INPUT');
});

test('renaming an editing ZINE raises its revision and withdraws approvals', async () => {
  const { api } = setup();
  const { zine } = await findEditingZine(api);
  assert.ok((await api.listApprovals(zine.id)).length > 0);
  assert.equal(await api.renameZine(zine.id, zine.title), zine.revision);
  const revision = await api.renameZine(zine.id, '  あたらしい  名前 ');
  assert.equal(revision, zine.revision + 1);
  const renamed = (await api.listZines(fakeGroupId)).find((candidate) => candidate.id === zine.id);
  assert.equal(renamed.title, 'あたらしい 名前');
  assert.deepEqual(await api.listApprovals(zine.id), []);
  await assertCode(api.renameZine(zine.id, '   '), 'INVALID_INPUT');
  const completed = (await api.listZines(fakeGroupId)).find((candidate) => candidate.status === 'completed');
  await assertCode(api.renameZine(completed.id, 'だめ'), 'INVALID_INPUT');
  await assertCode(api.renameZine('7b000000-0000-4000-8000-00000000dead', 'x'), 'NOT_FOUND');
});

test('one Theme post per slot, captions are kept short, and the clock names the slot', async () => {
  const { api, clock } = setup();
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
  const first = await api.getClock(fakeGroupId);
  assert.ok([1, 2, 3].includes(first.slot));
  const theme = await api.uploadPost(fakeGroupId, jpeg, undefined, '  ひとこと  そえる ');
  assert.equal(theme.kind, 'theme');
  assert.equal(theme.themeSlot, first.slot);
  assert.equal(theme.caption, 'ひとこと そえる');
  const second = await api.uploadPost(fakeGroupId, jpeg, undefined, '   ');
  assert.equal(second.kind, 'other');
  assert.equal('themeSlot' in second, false);
  assert.equal('caption' in second, false);
  await assertCode(api.uploadPost(fakeGroupId, jpeg, undefined, 'あ'.repeat(81)), 'INVALID_INPUT');

  // Six hours later the Group is in another slot (or another day): a new Theme post is possible.
  clock.ms += 6 * 3_600_000;
  const later = await api.getClock(fakeGroupId);
  assert.ok(later.slot !== first.slot || later.today !== first.today);
  assert.equal((await api.uploadPost(fakeGroupId, jpeg)).kind, 'theme');
});

test('notifications are listed newest first and can be marked read', async () => {
  const { api } = setup();
  const list = await api.listNotifications();
  assert.ok(list.length >= 2);
  assert.ok(list.every((item) => item.read === false && item.groupId === fakeGroupId));
  assert.ok(Date.parse(list[0].createdAt) >= Date.parse(list[1].createdAt));
  await api.markNotificationsRead();
  assert.ok((await api.listNotifications()).every((item) => item.read));
});

test('the preview signs in with an email code and out again', async () => {
  const api = createFakeGroupApi({ delayMs: 0, startEmpty: true, startSignedOut: true });
  assert.deepEqual(await api.getAuthState(), { status: 'signed-out' });
  await assertCode(api.ensureSession(), 'SIGNED_OUT');
  await assertCode(api.requestEmailCode('not an address'), 'INVALID_INPUT');
  await api.requestEmailCode(' Friend@Example.com ');
  await assertCode(api.verifyEmailCode('friend@example.com', '000000'), 'INVALID_INPUT');
  await api.verifyEmailCode('friend@example.com', '123 456');
  assert.deepEqual(await api.getAuthState(), {
    email: 'friend@example.com',
    guest: false,
    status: 'signed-in',
  });
  assert.ok((await api.ensureSession()).memberId);
  await api.signOut();
  assert.deepEqual(await api.getAuthState(), { status: 'signed-out' });
  await api.signInAsGuest();
  assert.deepEqual(await api.getAuthState(), { guest: true, status: 'signed-in' });
});

test('any Member sets the Group icon; a post photo cannot become one', async () => {
  const { api } = setup();
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
  const iconId = '7b000000-0000-4000-8000-00000000b001';
  assert.equal((await api.listGroups()).find((group) => group.id === fakeGroupId).iconPath, undefined);
  const path = await api.setGroupIcon(fakeGroupId, jpeg, iconId);
  assert.equal(path, `${fakeGroupId}/${iconId}`);
  const group = (await api.listGroups()).find((candidate) => candidate.id === fakeGroupId);
  assert.equal(group.iconPath, path);
  assert.equal(typeof (await api.getPhotoUrls([path]))[path], 'string');

  const post = await api.uploadPost(fakeGroupId, jpeg);
  await assertCode(api.setGroupIcon(fakeGroupId, jpeg, post.id), 'INVALID_INPUT');
  await assertCode(api.setGroupIcon('7b000000-0000-4000-8000-00000000ffff', jpeg), 'NOT_FOUND');
  await assertCode(api.setGroupIcon(fakeGroupId, 'not an image'), 'INVALID_INPUT');
});

test('photos are added to an editing ZINE in order, up to eight Pages', async () => {
  const { api, clock } = setup();
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
  const { zine } = await findEditingZine(api);
  const before = await api.listZinePages(zine.id);
  const first = await api.uploadPost(fakeGroupId, jpeg);
  const second = await api.uploadPost(fakeGroupId, jpeg);
  assert.ok((await api.listApprovals(zine.id)).length > 0);

  assert.equal(await api.addZinePages(zine.id, [first.id, second.id]), zine.revision + 1);
  const after = await api.listZinePages(zine.id);
  assert.deepEqual(
    after.map((page) => page.postId),
    [...before.map((page) => page.postId), first.id, second.id],
  );
  assert.deepEqual(
    after.map((page) => page.position),
    after.map((_, index) => index + 1),
  );
  assert.deepEqual(await api.listApprovals(zine.id), []);

  await assertCode(api.addZinePages(zine.id, [first.id]), 'INVALID_INPUT');
  await assertCode(api.addZinePages(zine.id, []), 'INVALID_INPUT');
  await assertCode(api.addZinePages(zine.id, ['7b000000-0000-4000-8000-00000000dead']), 'NOT_FOUND');
  await assertCode(api.addZinePages('7b000000-0000-4000-8000-00000000dead', [first.id]), 'NOT_FOUND');
  const extra = [];
  for (let index = 0; index < 9 - after.length; index += 1) {
    clock.ms += 24 * 60 * 60_000;
    extra.push((await api.uploadPost(fakeGroupId, jpeg)).id);
  }
  await assertCode(api.addZinePages(zine.id, extra), 'LIMIT_REACHED');
  const completed = (await api.listZines(fakeGroupId)).find((candidate) => candidate.status === 'completed');
  await assertCode(api.addZinePages(completed.id, [extra[0]]), 'INVALID_INPUT');
});

test('one reaction per Member per post, from the fixed set', async () => {
  const { api } = setup();
  const [heart, joy] = reactionEmojis;
  const post = (await api.listPosts(fakeGroupId)).find((candidate) => candidate.authorId !== fakeCurrentUserId);
  const mine = async () =>
    (await api.listReactions(fakeGroupId)).filter(
      (reaction) => reaction.postId === post.id && reaction.memberId === fakeCurrentUserId,
    );

  await api.setReaction(post.id, heart);
  await api.setReaction(post.id, joy);
  assert.deepEqual(await mine(), [{ emoji: joy, memberId: fakeCurrentUserId, postId: post.id }]);
  await api.setReaction(post.id, undefined);
  assert.deepEqual(await mine(), []);
  await api.setReaction(post.id, undefined);

  await assertCode(api.setReaction(post.id, 'x'), 'INVALID_INPUT');
  await assertCode(api.setReaction('7b000000-0000-4000-8000-00000000dead', heart), 'NOT_FOUND');
  assert.ok((await api.listReactions(fakeGroupId)).every((reaction) => mapPostReaction({
    emoji: reaction.emoji,
    member_id: reaction.memberId,
    post_id: reaction.postId,
  })));
});

test('the profile name and icon are the same in every Group', async () => {
  const { api } = setup();
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
  const secondId = await api.createGroup({ displayName: 'べつの名前', name: 'ふたつめ', timezone: 'Asia/Tokyo' });
  const myNames = async () => {
    const names = [];
    for (const group of await api.listGroups()) {
      const me = (await api.listMembers(group.id)).find((member) => member.memberId === fakeCurrentUserId);
      names.push(me.displayName);
    }
    return names;
  };

  // The new Group shows the name the person already has.
  assert.equal(new Set(await myNames()).size, 1);
  assert.equal(await api.setProfileName('  あたらしい  なまえ '), 'あたらしい なまえ');
  assert.deepEqual([...new Set(await myNames())], ['あたらしい なまえ']);
  assert.equal((await api.getProfile()).displayName, 'あたらしい なまえ');
  await assertCode(api.setProfileName('   '), 'INVALID_INPUT');

  const avatarId = '7b000000-0000-4000-8000-00000000c001';
  const path = await api.setProfileAvatar(jpeg, avatarId);
  assert.equal(path, `${fakeCurrentUserId}/${avatarId}`);
  for (const groupId of [fakeGroupId, secondId]) {
    const me = (await api.listMembers(groupId)).find((member) => member.memberId === fakeCurrentUserId);
    assert.equal(me.avatarPath, path);
  }
  assert.equal((await api.getProfile()).avatarPath, path);
  assert.equal(typeof (await api.getPhotoUrls([path]))[path], 'string');
  await assertCode(api.setProfileAvatar('not an image'), 'INVALID_INPUT');
});

test('someone in no Group has no profile yet', async () => {
  const api = createFakeGroupApi({ delayMs: 0, startEmpty: true });
  assert.equal(await api.getProfile(), undefined);
});

test('the same photo gets the same fingerprint in every Group, another photo a different one', async () => {
  const { api } = setup();
  const otherGroupId = await api.createGroup({ displayName: 'a', name: '写真部', timezone: 'Asia/Tokyo' });
  const same = jpegDataUri();
  const other = `data:image/jpeg;base64,${btoa('another-jpeg-bytes')}`;
  const here = await api.uploadPost(fakeGroupId, same);
  const there = await api.uploadPost(otherGroupId, same);
  const different = await api.uploadPost(otherGroupId, other);
  const hereFound = await api.listPhotoFingerprints(fakeGroupId);
  const thereFound = await api.listPhotoFingerprints(otherGroupId);
  assert.ok(hereFound[here.objectPath]);
  assert.equal(hereFound[here.objectPath], thereFound[there.objectPath]);
  assert.notEqual(thereFound[there.objectPath], thereFound[different.objectPath]);
  // Only the Group's own folder is listed.
  assert.equal(thereFound[here.objectPath], undefined);
  await assertCode(api.listPhotoFingerprints(unknownId), 'NOT_FOUND');
});

test('group chat: Members write, about a photo of the Group or not', async () => {
  const { api } = setup();
  const otherGroupId = await api.createGroup({ displayName: 'a', name: '写真部', timezone: 'Asia/Tokyo' });
  const posts = await api.listPosts(fakeGroupId);
  const theirs = posts.find((post) => post.authorId !== fakeCurrentUserId);
  assert.ok(theirs);
  // The seed has a little talk, unread.
  const chats = await api.listGroupChats();
  assert.deepEqual(chats.map((chat) => chat.groupId).sort(), [fakeGroupId, otherGroupId].sort());
  const club = chats.find((chat) => chat.groupId === fakeGroupId);
  assert.equal(club?.unread, true);
  assert.equal(club?.lastHasPost, true);
  assert.equal(chats.find((chat) => chat.groupId === otherGroupId)?.lastBody, undefined);

  await assertCode(api.sendGroupMessage(fakeGroupId, '   '), 'INVALID_INPUT');
  await assertCode(api.sendGroupMessage(unknownId, 'x'), 'NOT_FOUND');
  // A photo of another Group cannot be talked about here.
  await assertCode(api.sendGroupMessage(otherGroupId, 'x', theirs.id), 'NOT_FOUND');

  const id = '11111111-2222-4333-8444-555555555555';
  const sent = await api.sendGroupMessage(fakeGroupId, ' いい写真！ ', theirs.id, id);
  assert.equal(sent.body, 'いい写真！');
  assert.equal(sent.fromMe, true);
  assert.equal(sent.post?.id, theirs.id);
  assert.equal(sent.post?.authorId, theirs.authorId);
  // The same id again is the same message, not a second one.
  assert.equal((await api.sendGroupMessage(fakeGroupId, 'ちがう', theirs.id, id)).body, 'いい写真！');
  await api.sendGroupMessage(fakeGroupId, 'つづき');
  const messages = await api.listGroupMessages(fakeGroupId);
  assert.deepEqual(messages.slice(-2).map((message) => message.body), ['いい写真！', 'つづき']);
  // Writing is reading, and nothing tells anyone who read what.
  assert.equal((await api.listGroupChats()).find((chat) => chat.groupId === fakeGroupId)?.unread, false);
  assert.equal(JSON.stringify(messages).includes('read'), false);

  // Taken back: the message stays, the photo does not.
  const mine = posts.find((post) => post.authorId === fakeCurrentUserId && post.id !== theirs.id);
  assert.ok(mine);
  await api.sendGroupMessage(fakeGroupId, 'これ', mine.id);
  await api.removePost(mine.id).catch(() => undefined);
  const last = (await api.listGroupMessages(fakeGroupId)).at(-1);
  if ((await api.listPosts(fakeGroupId)).every((post) => post.id !== mine.id)) {
    assert.equal(last?.post?.removed, true);
    assert.equal(last?.post?.objectPath, undefined);
  }
});
