import assert from 'node:assert/strict';
import test from 'node:test';

import {
  answeredSlotsOf,
  buildSlotStrip,
  captionForUpload,
  captionMaxLength,
  describeNextPost,
  feedOf,
  formatPostTime,
  hasAnsweredSlot,
  mergeSamePhotos,
  posterTitleSize,
  postKindLabel,
  slotOfPost,
  sortNewestFirst,
  splitByToday,
  startsNewDay,
  summarizeSlotProgress,
  todayFeed,
} from '../src/group/groupTodayLogic.ts';
import { themeForSlot } from '../src/group/groupThemes.ts';
import { roomInZine, toggleChoice } from '../src/group/zinePickerLogic.ts';

const me = '11111111-1111-4111-8111-111111111111';
const yui = '22222222-2222-4222-8222-222222222222';
const mio = '33333333-3333-4333-8333-333333333333';
const today = '2026-10-13';

let counter = 0;
function post(overrides) {
  counter += 1;
  return {
    authorId: me,
    createdAt: `2026-10-13T0${counter % 10}:00:00Z`,
    groupId: 'g',
    id: `post-${counter}`,
    kind: 'theme',
    localDate: today,
    objectPath: `p/${counter}.jpg`,
    themeSlot: 1,
    ...overrides,
  };
}
const member = (memberId) => ({ displayName: memberId.slice(0, 2), memberId });
const members = [member(me), member(yui), member(mio)];

test('slotOfPost: Other has none, a legacy Theme post is the morning one', () => {
  assert.equal(slotOfPost({ kind: 'other' }), undefined);
  assert.equal(slotOfPost({ kind: 'other', themeSlot: 2 }), undefined);
  assert.equal(slotOfPost({ kind: 'theme', themeSlot: 3 }), 3);
  assert.equal(slotOfPost({ kind: 'theme' }), 1);
});

test('answeredSlotsOf / hasAnsweredSlot read only my Theme posts of today', () => {
  const posts = [
    post({ themeSlot: 2 }),
    post({ kind: 'other', themeSlot: undefined }),
    post({ authorId: yui, themeSlot: 3 }),
    post({ localDate: '2026-10-12', themeSlot: 3 }),
  ];
  assert.deepEqual(answeredSlotsOf(posts, today, me), [2]);
  assert.equal(hasAnsweredSlot(posts, today, me, 2), true);
  assert.equal(hasAnsweredSlot(posts, today, me, 3), false);
  assert.equal(hasAnsweredSlot(posts, today, yui, 3), true);
  assert.deepEqual(answeredSlotsOf([], today, me), []);
});

test('buildSlotStrip marks the current slot and the answered ones', () => {
  const strip = buildSlotStrip([post({ themeSlot: 1 })], today, me, 3);
  assert.deepEqual(
    strip.map((item) => [item.slot, item.label, item.current, item.answered]),
    [
      [1, '朝', false, true],
      [2, '昼', false, false],
      [3, '夜', true, false],
    ],
  );
});

test('todayFeed mixes mine and the others, newest first, today only', () => {
  const mineOld = post({ createdAt: '2026-10-13T01:00:00Z' });
  const mineNew = post({ createdAt: '2026-10-13T05:00:00Z', kind: 'other', themeSlot: undefined });
  const yuiPost = post({ authorId: yui, createdAt: '2026-10-13T03:00:00Z' });
  const mioPost = post({ authorId: mio, createdAt: '2026-10-13T04:00:00Z' });
  const yesterday = post({ createdAt: '2026-10-12T23:00:00Z', localDate: '2026-10-12' });
  const feed = todayFeed([mineOld, yuiPost, yesterday, mioPost, mineNew], today);
  assert.deepEqual(feed.map((item) => item.id), [mineNew.id, mioPost.id, yuiPost.id, mineOld.id]);
});

test('todayFeed breaks ties by id, does not mutate, and handles nothing', () => {
  const a = post({ authorId: yui, createdAt: '2026-10-13T03:00:00Z', id: 'a' });
  const b = post({ authorId: me, createdAt: '2026-10-13T03:00:00Z', id: 'b' });
  const input = [a, b];
  assert.deepEqual(todayFeed(input, today).map((item) => item.id), ['b', 'a']);
  assert.deepEqual(todayFeed([b, a], today).map((item) => item.id), ['b', 'a']);
  assert.deepEqual(input.map((item) => item.id), ['a', 'b']);
  assert.deepEqual(todayFeed([], today), []);
  assert.deepEqual(todayFeed([a], '2026-10-14'), []);
});

test('formatPostTime reads the time of day in the Group timezone', () => {
  assert.equal(formatPostTime('2026-10-13T05:05:00Z', 'Asia/Tokyo'), '14:05');
  assert.equal(formatPostTime('2026-10-13T15:30:00Z', 'Asia/Tokyo'), '00:30');
  assert.equal(formatPostTime('2026-10-13T05:05:00Z', 'UTC'), '05:05');
  assert.equal(formatPostTime('not a time', 'Asia/Tokyo'), '');
  assert.equal(formatPostTime('2026-10-13T05:05:00Z', 'Nowhere/Bad'), '');
});

test('sortNewestFirst is stable for equal or unreadable times and does not mutate', () => {
  const a = { createdAt: 'x', id: 'a' };
  const b = { createdAt: 'x', id: 'b' };
  const input = [a, b];
  assert.deepEqual(sortNewestFirst(input).map((item) => item.id), ['b', 'a']);
  assert.deepEqual(input.map((item) => item.id), ['a', 'b']);
});

test('summarizeSlotProgress counts Members who answered this slot, once each', () => {
  const posts = [
    post({ authorId: me, themeSlot: 3 }),
    post({ authorId: me, themeSlot: 3 }),
    post({ authorId: yui, themeSlot: 3 }),
    post({ authorId: mio, themeSlot: 1 }),
    post({ authorId: mio, kind: 'other', themeSlot: undefined }),
    post({ authorId: 'outsider', themeSlot: 3 }),
    post({ authorId: mio, localDate: '2026-10-12', themeSlot: 3 }),
  ];
  const summary = summarizeSlotProgress(posts, members, today, 3);
  assert.equal(summary.label, '3人中2人がこのテーマに投稿');
  assert.equal(summary.postedCount, 2);
  assert.equal(summary.memberCount, 3);
  assert.ok(Math.abs(summary.ratio - 2 / 3) < 1e-9);
  assert.equal(summarizeSlotProgress(posts, members, today, 2).postedCount, 0);
  const empty = summarizeSlotProgress([], [], today, 1);
  assert.equal(empty.ratio, 0);
  assert.equal(empty.memberCount, 0);
});

test('the progress line never names a Member', () => {
  const summary = summarizeSlotProgress([post({ authorId: yui })], members, today, 1);
  assert.match(summary.label, /^\d+人中\d+人がこのテーマに投稿$/);
});

test('postKindLabel gives slot and Theme title, or Other', () => {
  assert.equal(
    postKindLabel(post({ themeSlot: 3 })),
    `夜・${themeForSlot(today, 3).title}`,
  );
  assert.equal(postKindLabel(post({ themeSlot: 1 })), `朝・${themeForSlot(today, 1).title}`);
  assert.equal(postKindLabel(post({ kind: 'other', themeSlot: undefined })), 'Other');
});

test('describeNextPost says which kind the post will be', () => {
  assert.equal(describeNextPost(3, 'あかり', false), '夜のテーマ「あかり」への投稿になります。');
  assert.equal(
    describeNextPost(3, 'あかり', true),
    'このテーマには投稿済みなので、Otherとして追加されます。',
  );
});

test('captionForUpload trims, drops blanks and respects the limit', () => {
  assert.equal(captionForUpload(''), undefined);
  assert.equal(captionForUpload('  \n '), undefined);
  assert.equal(captionForUpload('  かえりみち  '), 'かえりみち');
  assert.equal(Array.from(captionForUpload('あ'.repeat(200))).length, captionMaxLength);
  assert.equal(captionForUpload('😀'.repeat(100)), '😀'.repeat(captionMaxLength));
});

test('posterTitleSize steps down for longer Themes', () => {
  assert.equal(posterTitleSize('あかり'), 'hero');
  assert.equal(posterTitleSize('ひなた日和'), 'heroMedium');
  assert.equal(posterTitleSize('おひるのいろ'), 'heroMedium');
  assert.equal(posterTitleSize('かえってきた場所'), 'heroSmall');
  assert.equal(posterTitleSize('いつもの道でみつけた小さなもの'), 'largeTitle');
});

test('the Feed mixes every Group, day and slot, newest first, each post once', () => {
  const morning = post({ createdAt: '2026-10-13T00:30:00Z', groupId: 'a', themeSlot: 1 });
  const evening = post({ createdAt: '2026-10-13T09:00:00Z', groupId: 'b', themeSlot: 3 });
  const other = post({ createdAt: '2026-10-13T05:00:00Z', groupId: 'a', kind: 'other', themeSlot: undefined });
  const lastWeek = post({ createdAt: '2026-10-06T05:00:00Z', groupId: 'b', localDate: '2026-10-06' });
  const feed = feedOf([lastWeek, morning, evening, other, morning]);
  assert.deepEqual(feed.map((item) => item.id), [evening.id, other.id, morning.id, lastWeek.id]);
  assert.deepEqual(feedOf([]), []);
});

test('the same photo by the same author in several Groups is one Feed entry', () => {
  const first = post({ authorId: 'u1', createdAt: '2026-10-13T01:00:00Z', groupId: 'a' });
  const copy = post({ authorId: 'u1', createdAt: '2026-10-13T01:00:05Z', groupId: 'b' });
  const later = post({ authorId: 'u1', createdAt: '2026-10-13T02:00:00Z', groupId: 'a' });
  // The same bytes from someone else stay their own post.
  const theirs = post({ authorId: 'u2', createdAt: '2026-10-13T03:00:00Z', groupId: 'b' });
  const unknown = post({ authorId: 'u1', createdAt: '2026-10-13T04:00:00Z', groupId: 'b' });
  const prints = new Map([
    [first.id, 'x'],
    [copy.id, 'x'],
    [later.id, 'y'],
    [theirs.id, 'x'],
  ]);
  const entries = mergeSamePhotos(feedOf([first, copy, later, theirs, unknown]), (item) =>
    prints.get(item.id),
  );
  assert.deepEqual(
    entries.map((entry) => [entry.post.id, entry.copies.map((item) => item.id)]),
    [
      [unknown.id, [unknown.id]],
      [theirs.id, [theirs.id]],
      [later.id, [later.id]],
      // The face is the copy posted first; the entry sits at its time.
      [first.id, [first.id, copy.id]],
    ],
  );
  assert.deepEqual(mergeSamePhotos([], () => 'x'), []);
});

test('a date line starts each day of the Feed', () => {
  const feed = [
    { localDate: '2026-10-13' },
    { localDate: '2026-10-13' },
    { localDate: '2026-10-12' },
    { localDate: '2026-10-10' },
  ];
  assert.deepEqual(feed.map((_, index) => startsNewDay(feed, index)), [true, false, true, true]);
});

test('the Group page keeps today open and folds earlier days, newest day first', () => {
  const early = post({ createdAt: '2026-10-13T01:00:00Z' });
  const late = post({ createdAt: '2026-10-13T08:00:00Z' });
  const yesterday = post({ createdAt: '2026-10-12T08:00:00Z', localDate: '2026-10-12' });
  const older = post({ createdAt: '2026-10-01T08:00:00Z', localDate: '2026-10-01' });
  const older2 = post({ createdAt: '2026-10-01T02:00:00Z', localDate: '2026-10-01' });
  const split = splitByToday([older, late, yesterday, early, older2], today);
  assert.deepEqual(split.today.map((item) => item.id), [early.id, late.id]);
  assert.deepEqual(
    split.earlier.map((day) => [day.date, day.posts.map((item) => item.id)]),
    [
      ['2026-10-12', [yesterday.id]],
      ['2026-10-01', [older2.id, older.id]],
    ],
  );
  assert.deepEqual(splitByToday([yesterday], today).today, []);
});

test('photos for a ZINE are chosen in tapping order up to the room left', () => {
  assert.equal(roomInZine(0, 12), 12);
  assert.equal(roomInZine(10, 12), 2);
  assert.equal(roomInZine(14, 12), 0);
  assert.deepEqual(toggleChoice([], 'a', 2), ['a']);
  assert.deepEqual(toggleChoice(['a'], 'b', 2), ['a', 'b']);
  assert.deepEqual(toggleChoice(['a', 'b'], 'c', 2), ['a', 'b']);
  assert.deepEqual(toggleChoice(['a', 'b'], 'a', 2), ['b']);
  assert.deepEqual(toggleChoice([], 'a', 0), []);
});

test('chat rows from the server are checked before they are shown', async () => {
  const { mapChatMessage, mapGroupChat } = await import('../src/group/groupApiMapping.ts');
  const id = '11111111-2222-4333-8444-555555555555';
  const group = '21111111-2222-4333-8444-555555555555';
  const path = `${group}/31111111-2222-4333-8444-555555555555`;
  const row = {
    body: 'やあ',
    created_at: '2026-10-20T00:00:00Z',
    from_me: false,
    group_id: group,
    id,
    sender_id: id,
    sender_name: 'ゆい',
    sender_avatar_path: null,
    post: { author_id: id, author_name: 'あなた', id, object_path: path, removed: false },
  };
  assert.deepEqual(mapChatMessage(row), {
    body: 'やあ',
    createdAt: '2026-10-20T00:00:00Z',
    fromMe: false,
    groupId: group,
    id,
    post: { authorId: id, authorName: 'あなた', id, objectPath: path, removed: false },
    senderId: id,
    senderName: 'ゆい',
  });
  // A taken-back photo keeps its place but loses its picture.
  assert.deepEqual(
    mapChatMessage({ ...row, post: { author_id: id, id, object_path: null, removed: true } })?.post,
    { authorId: id, id, removed: true },
  );
  assert.equal(mapChatMessage({ ...row, body: '' }), undefined);
  assert.equal(mapChatMessage({ ...row, sender_id: 'x' }), undefined);
  assert.deepEqual(
    mapGroupChat({ group_id: group, group_name: '放課後クラブ', icon_path: 'bad', last_body: null, last_at: null, last_from_me: null, last_has_post: null, unread: false }),
    { groupId: group, groupName: '放課後クラブ', lastFromMe: false, lastHasPost: false, unread: false },
  );
  assert.equal(mapGroupChat({ group_id: 'x', group_name: 'a', unread: false }), undefined);
});
