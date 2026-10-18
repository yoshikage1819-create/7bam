import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatRelativeTime,
  notificationSentence,
} from '../src/group/groupNotificationLogic.ts';
import { themeForSlot } from '../src/group/groupThemes.ts';

test('every notification kind reads as one plain sentence', () => {
  assert.equal(
    notificationSentence({ actorName: 'そうた', kind: 'post' }),
    'そうたさんが写真を投稿しました',
  );
  assert.equal(
    notificationSentence({ actorName: 'ゆい', kind: 'zine_created', zineTitle: '夏のおわり' }),
    'ゆいさんがZINE「夏のおわり」を作りはじめました',
  );
  assert.equal(
    notificationSentence({ kind: 'zine_completed', zineTitle: '夏のおわり' }),
    'ZINE「夏のおわり」が完成しました',
  );
  assert.equal(
    notificationSentence({ actorName: 'かい', kind: 'member_joined' }),
    'かいさんがグループに参加しました',
  );
});

test('a Theme notification names the slot and the Theme that began', () => {
  const title = themeForSlot('2026-10-19', 2).title;
  assert.equal(
    notificationSentence({ kind: 'theme', themeDate: '2026-10-19', themeSlot: 2 }),
    `昼のテーマ「${title}」がはじまりました`,
  );
  assert.match(
    notificationSentence({ kind: 'theme', themeDate: '2026-10-19', themeSlot: 1 }),
    /^朝のテーマ「.+」がはじまりました$/,
  );
  assert.equal(notificationSentence({ kind: 'theme' }), 'テーマが変わりました');
});

test('missing or blank names fall back to a neutral word', () => {
  assert.equal(notificationSentence({ kind: 'post' }), 'メンバーさんが写真を投稿しました');
  assert.equal(
    notificationSentence({ actorName: '  ', kind: 'member_joined' }),
    'メンバーさんがグループに参加しました',
  );
  assert.equal(
    notificationSentence({ kind: 'zine_created' }),
    'メンバーさんがZINE「ZINE」を作りはじめました',
  );
  assert.equal(notificationSentence({ kind: 'zine_completed' }), 'ZINE「ZINE」が完成しました');
});

test('sentences never count, rank or name who has not posted', () => {
  const kinds = ['post', 'zine_created', 'zine_completed', 'member_joined', 'reaction', 'theme'];
  for (const kind of kinds) {
    const sentence = notificationSentence({
      actorName: 'そうた',
      kind,
      themeDate: '2026-10-19',
      themeSlot: 3,
      zineTitle: '旅',
    });
    assert.doesNotMatch(sentence, /[0-9０-９]|まだ|位|人/);
  }
});

// Local-time dates, because "yesterday" is the viewer's calendar day.
const now = new Date(2026, 9, 13, 10, 30, 0).getTime();
const ago = (ms) => new Date(now - ms).toISOString();
const minute = 60_000;
const hour = 60 * minute;

test('under a minute reads 「たった今」', () => {
  assert.equal(formatRelativeTime(ago(0), now), 'たった今');
  assert.equal(formatRelativeTime(ago(59_999), now), 'たった今');
});

test('minutes up to the hour', () => {
  assert.equal(formatRelativeTime(ago(minute), now), '1分前');
  assert.equal(formatRelativeTime(ago(5 * minute), now), '5分前');
  assert.equal(formatRelativeTime(ago(59 * minute + 59_000), now), '59分前');
});

test('hours up to a day', () => {
  assert.equal(formatRelativeTime(ago(hour), now), '1時間前');
  assert.equal(formatRelativeTime(ago(3 * hour), now), '3時間前');
  assert.equal(formatRelativeTime(ago(24 * hour - 1), now), '23時間前');
});

test('the previous calendar day reads 「きのう」', () => {
  assert.equal(formatRelativeTime(ago(24 * hour), now), 'きのう');
  assert.equal(formatRelativeTime(new Date(2026, 9, 12, 0, 5).toISOString(), now), 'きのう');
});

test('older notifications show the date', () => {
  assert.equal(formatRelativeTime(new Date(2026, 9, 11, 23, 0).toISOString(), now), '10月11日');
  assert.equal(formatRelativeTime(new Date(2026, 8, 3, 9, 0).toISOString(), now), '9月3日');
});

test('a date in another year includes the year', () => {
  assert.equal(
    formatRelativeTime(new Date(2025, 11, 31, 9, 0).toISOString(), now),
    '2025年12月31日',
  );
});

test('a future timestamp reads 「たった今」', () => {
  assert.equal(formatRelativeTime(new Date(now + 5 * minute).toISOString(), now), 'たった今');
});

test('an unreadable timestamp gives no text instead of a wrong one', () => {
  assert.equal(formatRelativeTime('not a date', now), '');
});
