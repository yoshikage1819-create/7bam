import assert from 'node:assert/strict';
import test from 'node:test';

import { themeForLocalDate } from '../src/demo/demoState.ts';
import {
  formatSlotTimeLeft,
  isThemeSlot,
  msLeftInThemeSlot,
  themeForSlot,
  themeSlotLabel,
  themeSlots,
} from '../src/group/groupThemes.ts';

test('a day has three different Themes and the morning one is the Theme the day already had', () => {
  for (const date of ['2026-10-10', '2026-10-13', '2027-01-01']) {
    const titles = themeSlots.map((slot) => themeForSlot(date, slot).title);
    assert.equal(new Set(titles).size, 3);
    assert.equal(titles[0], themeForLocalDate(date).title);
    for (const slot of themeSlots) {
      const theme = themeForSlot(date, slot);
      assert.ok(theme.title.length > 0 && theme.description.length > 0);
    }
  }
  assert.deepEqual(themeSlots.map(themeSlotLabel), ['朝', '昼', '夜']);
  assert.equal(isThemeSlot(2), true);
  assert.equal(isThemeSlot(0), false);
  assert.equal(isThemeSlot('1'), false);
});

test('time left in a Theme slot follows the Group timezone and the slot boundaries', () => {
  // 2026-10-10T01:30:00Z is 10:30 in Tokyo: 30 minutes of the morning slot left.
  assert.equal(msLeftInThemeSlot(Date.UTC(2026, 9, 10, 1, 30, 0), 'Asia/Tokyo'), 30 * 60_000);
  // 12:00 in Tokyo: five hours of the daytime slot left.
  assert.equal(msLeftInThemeSlot(Date.UTC(2026, 9, 10, 3, 0, 0), 'Asia/Tokyo'), 5 * 3_600_000);
  // 21:30 in Tokyo: two and a half hours of the evening slot left.
  assert.equal(msLeftInThemeSlot(Date.UTC(2026, 9, 10, 12, 30, 0), 'Asia/Tokyo'), 2.5 * 3_600_000);
  assert.equal(msLeftInThemeSlot(Number.NaN, 'Asia/Tokyo'), undefined);
  assert.equal(msLeftInThemeSlot(0, 'Not/AZone'), undefined);
  assert.equal(formatSlotTimeLeft(5 * 3_600_000), 'このテーマはあと5時間');
  assert.equal(formatSlotTimeLeft(30 * 60_000), 'このテーマはあと30分');
  assert.equal(formatSlotTimeLeft(20_000), 'まもなく次のテーマに変わります');
  assert.equal(formatSlotTimeLeft(undefined), undefined);
});
