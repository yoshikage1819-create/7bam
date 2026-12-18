import assert from 'node:assert/strict';
import test from 'node:test';

import { dateCardOf, gridItemsOf, weekdayCardColors } from '../src/group/gifGrid.ts';
import {
  addReplySticker,
  moveReplySticker,
  ownLayerOf,
  replyStickerId,
  replyStickerKeys,
  replySummary,
  stickerPictureUrl,
} from '../src/group/postStickers.ts';
import {
  dateStampText,
  filterPixels,
  findRetroFilter,
  lowResolution,
  retroFilters,
  video8DateText,
  video8TimeText,
} from '../src/group/retroFilters.ts';
import {
  dragPosition,
  glideStep,
  restingIndex,
  spiral,
  tileLayout,
} from '../src/group/spiralLayout.ts';
import { createEmptyPageDecorationSnapshot } from '../src/stickers/stickerSchema.ts';
import { timeColor, timeShadow } from '../src/group/timeColors.ts';

test('the spiral puts the hero in the middle, three times the size of its neighbours', () => {
  const hero = tileLayout(4, 4, 390, 760);
  const next = tileLayout(5, 4, 390, 760);
  assert.equal(hero.hero, true);
  assert.equal(next.hero, false);
  assert.ok(Math.abs(hero.x + hero.size / 2 - 195) < 0.001);
  assert.ok(hero.size > next.size * 2.5);
  assert.ok(hero.zIndex > next.zIndex);
  assert.equal(hero.blur, 0);
  assert.equal(hero.opacity, 1);
});

test('posts further out are smaller, fainter, blurrier and darker; passed ones fade', () => {
  const near = tileLayout(6, 0, 390, 760);
  const far = tileLayout(15, 0, 390, 760);
  assert.ok(far.size < near.size);
  assert.ok(far.blur > near.blur);
  assert.ok(far.dim > near.dim);
  assert.equal(tileLayout(13, 0, 390, 760).opacity, 0);
  assert.ok(tileLayout(0, 0.5, 390, 760).opacity < 1);
  assert.equal(tileLayout(0, 1, 390, 760).opacity, 0);
});

test('only the hero, the next posts and the one just passed play their GIF', () => {
  const live = Array.from({ length: 12 }, (_, index) => tileLayout(index, 3, 390, 760).live);
  assert.deepEqual(
    live.map((value, index) => (value ? index : -1)).filter((index) => index >= 0),
    [2, 3, 4, 5, 6, 7],
  );
  assert.equal(spiral.live, 5);
});

test('a flick always comes to rest on one post, within the list', () => {
  assert.equal(restingIndex(2.2, 0, 10), 2);
  assert.equal(restingIndex(2.2, 0.05, 10), 3);
  assert.equal(restingIndex(2.2, -5, 10), 0);
  assert.equal(restingIndex(8.9, 5, 10), 9);
  let position = 2.2;
  for (let frame = 0; frame < 400 && position !== 5; frame += 1) position = glideStep(position, 5);
  assert.equal(position, 5);
  assert.ok(dragPosition(0, 2, 10) < 0 && dragPosition(0, 2, 10) > -2);
});

test('the Group grid puts a weekday coloured date card where the day changes', () => {
  const card = dateCardOf('2026-12-15');
  assert.deepEqual(card, {
    background: '#ffd21f',
    day: '12.15',
    text: '#111111',
    weekday: 'TUE',
    year: '2026',
  });
  assert.equal(dateCardOf('2026-12-13').background, weekdayCardColors[0].background);
  assert.equal(dateCardOf('2026-12-19').weekday, 'SAT');
  const items = gridItemsOf([
    { id: 'a', localDate: '2026-12-15' },
    { id: 'b', localDate: '2026-12-15' },
    { id: 'c', localDate: '2026-12-14' },
  ]);
  assert.deepEqual(
    items.map((item) => (item.kind === 'date' ? item.card.day : item.post.id)),
    ['12.15', 'a', 'b', '12.14', 'c'],
  );
});

test('there are seven retro looks and a plain one, each lowering the resolution', () => {
  assert.equal(retroFilters.length, 8);
  assert.equal(retroFilters[0].id, 'plain');
  const flip = lowResolution(findRetroFilter('flip-phone'), 300, 400);
  assert.ok(flip.width < 80 && flip.width >= 8);
  assert.deepEqual(lowResolution(findRetroFilter('plain'), 210, 280), { height: 280, width: 210 });
  for (const filter of retroFilters) {
    const data = new Uint8ClampedArray(4 * 4 * 4).fill(120);
    filterPixels(filter, data, 4, 4, true, () => 0.5);
    assert.ok(data.every((value) => value >= 0 && value <= 255));
  }
  const mono = new Uint8ClampedArray([200, 40, 40, 255]);
  filterPixels(findRetroFilter('mono'), mono, 1, 1, false, () => 0.5);
  assert.equal(mono[0], mono[1]);
  assert.equal(mono[1], mono[2]);
  const greens = new Uint8ClampedArray([255, 255, 255, 255]);
  filterPixels(findRetroFilter('four-tone'), greens, 1, 1, false);
  assert.deepEqual([...greens.slice(0, 3)], [155, 188, 15]);
});

test('the date and camcorder texts look like the real ones', () => {
  const date = new Date(2026, 11, 16, 9, 5);
  assert.equal(dateStampText(date), "'26 12 16");
  assert.equal(video8DateText(date), 'DEC.16 2026');
  assert.equal(video8TimeText(65_000), '0:00:05');
});

const layer = (postId, memberId, placements, createdAt = '2026-12-15T10:00:00Z') => ({
  createdAt,
  decoration: { bundledStickerPlacements: placements, doodleLayer: { strokes: [] } },
  memberId,
  postId,
  revision: 1,
});

test('a sticker reply goes on the own layer, and the caption counts every sticker', () => {
  assert.equal(replyStickerKeys.length, 12);
  const empty = createEmptyPageDecorationSnapshot();
  const one = addReplySticker(empty, replyStickerId('fire'), 'reply-1', () => 0.5);
  assert.ok(one);
  assert.equal(one.bundledStickerPlacements.length, 1);
  assert.equal(one.bundledStickerPlacements[0].x, 0.5);
  const two = addReplySticker(one, replyStickerId('joy'), 'reply-1', () => 0);
  assert.ok(two);
  assert.notEqual(two.bundledStickerPlacements[0].placementId, two.bundledStickerPlacements[1].placementId);
  assert.equal(addReplySticker(empty, 'bundled-nothing-v1', 'reply-1'), undefined);
  const moved = moveReplySticker(two, two.bundledStickerPlacements[1].placementId, 1.4, 0.25);
  assert.equal(moved.bundledStickerPlacements[1].x, 1);
  assert.equal(moved.bundledStickerPlacements[1].y, 0.25);

  const layers = [
    layer('p1', 'yui', two.bundledStickerPlacements),
    layer('p1', 'ken', [{ ...one.bundledStickerPlacements[0], stickerId: replyStickerId('clap') }], '2026-12-15T11:00:00Z'),
    layer('p2', 'ken', one.bundledStickerPlacements),
  ];
  assert.deepEqual(replySummary(layers, 'p1'), { count: 3, keys: ['clap', 'joy', 'fire'] });
  assert.deepEqual(replySummary(layers, 'p3'), { count: 0, keys: [] });
  assert.equal(ownLayerOf(layers, 'p1', 'ken').revision, 1);
  assert.equal(ownLayerOf(layers, 'p1', 'mio').revision, 0);
  assert.equal(stickerPictureUrl(replyStickerId('fire')), 'stickers/anim/fire.webp');
  assert.equal(stickerPictureUrl('bundled-emoji-fire-v1'), undefined);
});

test('the hero shadow takes the colour of the time of day it was posted', () => {
  assert.deepEqual(timeColor(12), [110, 180, 255]);
  assert.deepEqual(timeColor(0), timeColor(24));
  assert.deepEqual(timeColor(18), [255, 92, 122]);
  const dusk = timeColor(17);
  assert.ok(dusk[0] === 255 && dusk[1] < 172 && dusk[1] > 92);
  assert.match(timeShadow('2026-12-16T03:00:00Z'), /^0 34px 70px -10px rgba\(\d+, \d+, \d+, 0\.75\)/);
});
