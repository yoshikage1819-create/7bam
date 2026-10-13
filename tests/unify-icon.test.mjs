import assert from 'node:assert/strict';
import test from 'node:test';

import { unifyOldIcon } from '../src/group/unifyIcon.ts';

const me = 'me';

function stubApi({ profile, membersByGroup }) {
  const calls = [];
  return {
    calls,
    getPhotoUrls: async (paths) => Object.fromEntries(paths.map((path) => [path, `url:${path}`])),
    getProfile: async () => profile,
    listMembers: async (groupId) => {
      calls.push(`members:${groupId}`);
      return membersByGroup[groupId] ?? [];
    },
    setProfileAvatar: async (jpeg) => {
      calls.push(`set:${jpeg}`);
      return 'me/new';
    },
  };
}

const readJpeg = async (url) => `jpeg-of-${url}`;

test('an icon that exists in one Group becomes the icon everywhere', async () => {
  const api = stubApi({
    membersByGroup: {
      a: [{ displayName: 'x', memberId: me }],
      b: [{ avatarPath: 'b/old', displayName: 'x', memberId: me }],
    },
    profile: { displayName: 'x' },
  });
  assert.equal(await unifyOldIcon(api, ['a', 'b'], me, readJpeg), 'me/new');
  assert.deepEqual(api.calls, ['members:a', 'members:b', 'set:jpeg-of-url:b/old']);
});

test('the Group listed first wins when two Groups have different icons', async () => {
  const api = stubApi({
    membersByGroup: {
      a: [{ avatarPath: 'a/old', displayName: 'x', memberId: me }],
      b: [{ avatarPath: 'b/old', displayName: 'x', memberId: me }],
    },
    profile: { displayName: 'x' },
  });
  await unifyOldIcon(api, ['a', 'b'], me, readJpeg);
  assert.deepEqual(api.calls, ['members:a', 'set:jpeg-of-url:a/old']);
});

test('nothing happens when the person already has an icon, or has none anywhere', async () => {
  const already = stubApi({
    membersByGroup: { a: [{ avatarPath: 'a/old', displayName: 'x', memberId: me }] },
    profile: { avatarPath: 'me/icon', displayName: 'x' },
  });
  assert.equal(await unifyOldIcon(already, ['a'], me, readJpeg), undefined);
  assert.deepEqual(already.calls, []);

  const none = stubApi({
    membersByGroup: { a: [{ displayName: 'x', memberId: me }] },
    profile: { displayName: 'x' },
  });
  assert.equal(await unifyOldIcon(none, ['a'], me, readJpeg), undefined);
  assert.deepEqual(none.calls, ['members:a']);

  const noProfile = stubApi({ membersByGroup: {}, profile: undefined });
  assert.equal(await unifyOldIcon(noProfile, ['a'], me, readJpeg), undefined);
});

test('an icon that cannot be read is skipped, and another person’s icon is never used', async () => {
  const api = stubApi({
    membersByGroup: {
      a: [
        { avatarPath: 'a/theirs', displayName: 'y', memberId: 'other' },
        { avatarPath: 'a/broken', displayName: 'x', memberId: me },
      ],
    },
    profile: { displayName: 'x' },
  });
  assert.equal(await unifyOldIcon(api, ['a'], me, async () => undefined), undefined);
  assert.deepEqual(api.calls, ['members:a']);
});
