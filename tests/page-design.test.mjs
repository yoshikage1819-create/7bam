import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPageDesign } from '../src/group/zineStyles.ts';
import {
  createLocalDoodleHistoryState,
  reduceLocalDoodleHistory,
} from '../src/mocks/doodleHistory.ts';
import {
  createPageDesign,
  estimateTextWidth,
  measureDesignText,
  monoValue,
  pageDesignLimits,
  validatePageDesign,
} from '../src/stickers/pageDesign.ts';
import {
  createPageDecorationSnapshot,
  validatePageDecorationSnapshot,
} from '../src/stickers/stickerSchema.ts';

const text = { align: 'left', band: 'none', color: 'white', rotation: 0, size: 0.1, text: 'ZINE', x: 0.1, y: 0.1 };
const design = {
  frame: { height: 1, width: 1, x: 0, y: 0 },
  paper: 'black',
  style: 'bold',
  texts: [text],
  tone: 'color',
};

test('a design is checked field by field', () => {
  assert.equal(validatePageDesign(design), true);
  assert.equal(validatePageDesign({ ...design, headline: 'ひとこと' }), true);
  assert.equal(validatePageDesign({ ...design, extra: 1 }), false);
  assert.equal(validatePageDesign({ ...design, tone: 'sepia' }), false);
  assert.equal(validatePageDesign({ ...design, style: 'other' }), false);
  assert.equal(validatePageDesign({ ...design, frame: { height: 1, width: 1, x: 0.2, y: 0 } }), false);
  assert.equal(validatePageDesign({ ...design, frame: { height: 0.05, width: 1, x: 0, y: 0 } }), false);
  assert.equal(validatePageDesign({ ...design, headline: '' }), false);
  assert.equal(validatePageDesign({ ...design, texts: [{ ...text, color: 'blue' }] }), false);
  assert.equal(validatePageDesign({ ...design, texts: [{ ...text, rotation: 45 }] }), false);
  assert.equal(validatePageDesign({ ...design, texts: [{ ...text, text: ' ' }] }), false);
  assert.equal(validatePageDesign({ ...design, texts: [{ ...text, x: 1.2 }] }), false);
  assert.equal(
    validatePageDesign({ ...design, texts: [{ ...text, text: 'x'.repeat(pageDesignLimits.textLength + 1) }] }),
    false,
  );
  assert.equal(
    validatePageDesign({ ...design, texts: Array.from({ length: pageDesignLimits.texts + 1 }, () => text) }),
    false,
  );
  assert.equal(createPageDesign({ ...design, tone: 'sepia' }), undefined);
  assert.equal(Object.isFrozen(createPageDesign(design)), true);
});

test('a Page without a design is stored exactly as before', () => {
  const plain = createPageDecorationSnapshot();
  assert.deepEqual(Object.keys(plain), ['bundledStickerPlacements', 'doodleLayer']);
  assert.equal(validatePageDecorationSnapshot(plain), true);
  const styled = createPageDecorationSnapshot({ design });
  assert.deepEqual(Object.keys(styled), ['bundledStickerPlacements', 'design', 'doodleLayer']);
  assert.equal(validatePageDecorationSnapshot(styled), true);
  assert.equal(validatePageDecorationSnapshot(JSON.parse(JSON.stringify(styled))), true);
  assert.equal(createPageDecorationSnapshot({ design: { ...design, paper: 'blue' } }), undefined);
  assert.equal(validatePageDecorationSnapshot({ ...plain, design: { ...design, paper: 'blue' } }), false);
  assert.equal(validatePageDecorationSnapshot({ ...plain, other: 1 }), false);
});

test('the design is one Undo step and survives other edits', () => {
  let state = createLocalDoodleHistoryState();
  state = reduceLocalDoodleHistory(state, { design: createPageDesign(design), type: 'set-design' });
  assert.equal(state.present.design?.style, 'bold');
  assert.equal(state.past.length, 1);
  // Setting the same design again changes nothing.
  assert.equal(reduceLocalDoodleHistory(state, { design: createPageDesign(design), type: 'set-design' }), state);
  state = reduceLocalDoodleHistory(state, { type: 'start-drawing' });
  state = reduceLocalDoodleHistory(state, {
    stroke: {
      createdOrder: 0,
      points: [
        { order: 0, x: 0.1, y: 0.1 },
        { order: 1, x: 0.2, y: 0.2 },
      ],
      strokeId: 'local-doodle-stroke-test-0',
    },
    type: 'complete-stroke',
  });
  state = reduceLocalDoodleHistory(state, { type: 'finish-drawing' });
  if (state.present.doodleLayer.strokes.length === 1) {
    assert.equal(state.present.design?.style, 'bold');
  }
  state = reduceLocalDoodleHistory(state, { design: undefined, type: 'set-design' });
  assert.equal(state.present.design, undefined);
  state = reduceLocalDoodleHistory(state, { type: 'undo' });
  assert.equal(state.present.design?.style, 'bold');
});

test('lines are measured the same way everywhere', () => {
  assert.equal(estimateTextWidth('写真'), 2);
  assert.ok(Math.abs(estimateTextWidth('AB 1') - (0.66 * 3 + 0.3)) < 1e-9);
  const box = measureDesignText({ ...text, align: 'center', band: 'red', text: '写真' }, 1000);
  assert.equal(box.fontSize, 100);
  assert.equal(box.width, 200);
  assert.equal(box.left, -100);
  assert.ok(box.band && box.band.x < box.left && box.band.width > box.width);
  assert.equal(measureDesignText({ ...text, align: 'right' }, 1000).left, -measureDesignText(text, 1000).width);
  assert.equal(measureDesignText(text, 1000).band, undefined);
  assert.equal(monoValue(255, 255, 255), 255);
  assert.equal(monoValue(0, 0, 0), 0);
  assert.equal(monoValue(128, 128, 128), 128);
});

test('every Page of both styles gets a valid design that stays on the Page', () => {
  for (const style of ['bold', 'mono']) {
    for (const count of [1, 2, 8]) {
      for (let index = 0; index < count; index += 1) {
        for (const extra of [
          {},
          { author: 'うんち漏らし', caption: 'とても長いひとことをここに書いてみるとどうなるかをたしかめるための文章です。まだ続きます。', date: '2026-10-13' },
          { author: 'A', caption: 'cap', headline: '  自分の見出し  ' },
        ]) {
          const made = buildPageDesign(style, { count, index, title: 'First Group の秋', ...extra });
          assert.equal(validatePageDesign(made), true);
          assert.equal(made.style, style);
          assert.equal(made.tone, style === 'mono' ? 'mono' : 'color');
          for (const item of made.texts) {
            const box = measureDesignText(item, 1);
            // Along the line: sideways for level lines, up and down for turned ones.
            const along = item.rotation === 0 ? item.x : item.y * (4 / 3);
            const limit = item.rotation === 0 ? 1 : 4 / 3;
            const start = item.rotation === -90 ? along - (box.left + box.width) : along + box.left;
            assert.ok(start >= -0.001, `${style} ${index}/${count} "${item.text}" starts off the Page`);
            assert.ok(start + box.width <= limit + 0.001, `${style} ${index}/${count} "${item.text}" runs off the Page`);
          }
        }
      }
    }
  }
});

test('a style uses the headline before the caption and keeps it', () => {
  const withBoth = buildPageDesign('bold', { caption: 'cap', count: 3, headline: '見出し', index: 1, title: 't' });
  assert.equal(withBoth.headline, '見出し');
  assert.ok(withBoth.texts.some((item) => item.text === '見出し'));
  assert.ok(!withBoth.texts.some((item) => item.text === 'CAP'));
  const captionOnly = buildPageDesign('bold', { caption: 'cap', count: 3, index: 1, title: 't' });
  assert.equal(captionOnly.headline, undefined);
  assert.ok(captionOnly.texts.some((item) => item.text === 'CAP'));
  const cover = buildPageDesign('mono', { count: 3, date: '2026-10-13', index: 0, title: 'title' });
  assert.ok(cover.texts.some((item) => item.text === 'TITLE'));
  assert.ok(cover.texts.some((item) => item.text === '2026.10.13'));
  assert.equal(cover.paper, 'black');
});

test('white paper gets black ink without an outline; every other Page keeps the white pen', async () => {
  const { buildPageImagePlan, pagePen } = await import('../src/demo/pageImage.ts');
  const { createPageDecorationSnapshot } = await import('../src/stickers/stickerSchema.ts');
  for (let index = 0; index < 8; index += 1) {
    const mono = buildPageDesign('mono', { count: 8, index, title: 't' });
    assert.equal(mono.ink, mono.paper === 'white' ? 'black' : undefined);
    assert.equal(buildPageDesign('bold', { count: 8, index, title: 't' }).ink, undefined);
  }
  assert.deepEqual(pagePen('black'), { color: '#111111', outline: false, width: 3 });
  assert.equal(pagePen(undefined).outline, true);
  const white = buildPageDesign('mono', { count: 8, index: 1, title: 't' });
  assert.equal(buildPageImagePlan(createPageDecorationSnapshot({ design: white }), 1080).pen.color, '#111111');
  assert.equal(buildPageImagePlan(createPageDecorationSnapshot(), 1080).pen.color, '#FFFFFF');
  assert.equal(validatePageDesign({ ...white, ink: 'white' }), false);
  assert.equal(createPageDesign(JSON.parse(JSON.stringify(white))).ink, 'black');
});
