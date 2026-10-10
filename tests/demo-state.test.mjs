import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { createPageDoodleLayer } from '../src/doodle/strokeSchema.ts';
import {
  createInitialDemoState,
  demoMaxPhotos,
  demoZineMaxPages,
  isPhotoReferenced,
  localDateKey,
  reduceDemoState,
  restoreDemoState,
  themeForLocalDate,
} from '../src/demo/demoState.ts';
import { createPageDecorationSnapshot } from '../src/stickers/stickerSchema.ts';

const jst = -540;
const noonJst = Date.UTC(2026, 9, 9, 3, 0, 0);

function addPhoto(state, id, createdAtMs = noonJst) {
  return reduceDemoState(state, {
    createdAtMs,
    id,
    timezoneOffsetMinutes: jst,
    type: 'add-photo',
    uri: `data:image/jpeg;base64,${id}`,
  });
}

function stateWithZine() {
  let state = createInitialDemoState();
  state = addPhoto(state, 'photo-a');
  state = addPhoto(state, 'photo-b');
  return reduceDemoState(state, {
    createdAtMs: noonJst,
    id: 'zine-1',
    photoIds: ['photo-b', 'photo-a'],
    title: '  はじめての   ZINE ',
    type: 'create-zine',
  });
}

function decorationWithStroke() {
  return createPageDecorationSnapshot({
    doodleLayer: createPageDoodleLayer([
      {
        createdOrder: 0,
        points: [
          { order: 0, x: 0.1, y: 0.1 },
          { order: 1, x: 0.5, y: 0.6 },
        ],
        strokeId: 'local-doodle-stroke-test-0',
      },
    ]),
  });
}

test('local date follows the device timezone across the UTC day boundary', () => {
  // 2026-10-09 23:30 JST is still 2026-10-09 locally although it is 14:30 UTC.
  assert.equal(localDateKey(Date.UTC(2026, 9, 9, 14, 30), jst), '2026-10-09');
  // 2026-10-10 00:30 JST is 2026-10-09 15:30 UTC.
  assert.equal(localDateKey(Date.UTC(2026, 9, 9, 15, 30), jst), '2026-10-10');
  assert.equal(localDateKey(Number.NaN, jst), undefined);
});

test('the theme is stable within a day and changes on the next day', () => {
  assert.deepEqual(themeForLocalDate('2026-10-09'), themeForLocalDate('2026-10-09'));
  assert.notEqual(
    themeForLocalDate('2026-10-09').title,
    themeForLocalDate('2026-10-10').title,
  );
  assert.ok(themeForLocalDate('not-a-date').title.length > 0);
});

test('the first photo of a local day is the Theme post and later ones are Other', () => {
  let state = addPhoto(createInitialDemoState(), 'photo-1');
  state = addPhoto(state, 'photo-2');
  // Next local day starts with a Theme post again.
  state = addPhoto(state, 'photo-3', noonJst + 24 * 60 * 60 * 1000);

  assert.deepEqual(
    state.photos.map(({ kind, localDate }) => [kind, localDate]),
    [
      ['theme', '2026-10-09'],
      ['other', '2026-10-09'],
      ['theme', '2026-10-10'],
    ],
  );
  assert.equal(state.photos[0].themeTitle, themeForLocalDate('2026-10-09').title);
});

test('adding a photo rejects duplicates, empty input, and anything past the limit', () => {
  const one = addPhoto(createInitialDemoState(), 'photo-1');
  assert.equal(addPhoto(one, 'photo-1'), one);
  assert.equal(
    reduceDemoState(one, {
      createdAtMs: noonJst,
      id: 'photo-2',
      timezoneOffsetMinutes: jst,
      type: 'add-photo',
      uri: '',
    }),
    one,
  );

  let full = createInitialDemoState();
  for (let index = 0; index < demoMaxPhotos; index += 1) {
    full = addPhoto(full, `photo-${index}`);
  }
  assert.equal(full.photos.length, demoMaxPhotos);
  assert.equal(addPhoto(full, 'photo-over'), full);
});

test('a ZINE keeps the chosen page order and starts with empty decorations', () => {
  const state = stateWithZine();
  const [zine] = state.zines;

  assert.equal(zine.title, 'はじめての ZINE');
  assert.equal(zine.status, 'editing');
  assert.deepEqual(
    zine.pages.map((page) => page.photoId),
    ['photo-b', 'photo-a'],
  );
  assert.ok(
    zine.pages.every(
      (page) =>
        page.decoration.doodleLayer.strokes.length === 0 &&
        page.decoration.bundledStickerPlacements.length === 0,
    ),
  );
});

test('creating a ZINE fails closed on unknown, duplicate, empty, or too many photos', () => {
  let state = createInitialDemoState();
  for (let index = 0; index <= demoZineMaxPages; index += 1) {
    state = addPhoto(state, `photo-${index}`);
  }
  const create = (photoIds, title = 'ZINE') =>
    reduceDemoState(state, {
      createdAtMs: noonJst,
      id: 'zine-x',
      photoIds,
      title,
      type: 'create-zine',
    });

  assert.equal(create([]), state);
  assert.equal(create(['photo-0', 'missing']), state);
  assert.equal(create(['photo-0', 'photo-0']), state);
  assert.equal(create(state.photos.map((photo) => photo.id)), state);
  assert.equal(create(['photo-0'], '   '), state);
  assert.equal(create(['photo-0']).zines.length, 1);
});

test('a photo referenced by a ZINE is never removed, an unreferenced one is', () => {
  let state = addPhoto(stateWithZine(), 'photo-c');

  assert.equal(isPhotoReferenced(state, 'photo-a'), true);
  assert.equal(reduceDemoState(state, { photoId: 'photo-a', type: 'remove-photo' }), state);

  state = reduceDemoState(state, { photoId: 'photo-c', type: 'remove-photo' });
  assert.deepEqual(
    state.photos.map((photo) => photo.id),
    ['photo-a', 'photo-b'],
  );
});

test('page decorations save only for valid snapshots on an existing editing page', () => {
  const state = stateWithZine();
  const pageId = state.zines[0].pages[0].id;
  const decoration = decorationWithStroke();
  const save = (overrides) =>
    reduceDemoState(state, {
      decoration,
      pageId,
      type: 'save-page-decoration',
      zineId: 'zine-1',
      ...overrides,
    });

  assert.equal(save({}).zines[0].pages[0].decoration, decoration);
  assert.equal(save({ pageId: 'missing-page' }), state);
  assert.equal(save({ zineId: 'missing-zine' }), state);
  assert.equal(save({ decoration: { doodleLayer: {}, bundledStickerPlacements: [] } }), state);
});

test('a completed ZINE is permanently locked against every later change', () => {
  const editing = stateWithZine();
  const pageId = editing.zines[0].pages[0].id;
  const completed = reduceDemoState(editing, {
    completedAtMs: noonJst + 1,
    type: 'complete-zine',
    zineId: 'zine-1',
  });

  assert.equal(completed.zines[0].status, 'completed');
  assert.equal(completed.zines[0].completedAtMs, noonJst + 1);
  assert.equal(
    reduceDemoState(completed, {
      decoration: decorationWithStroke(),
      pageId,
      type: 'save-page-decoration',
      zineId: 'zine-1',
    }),
    completed,
  );
  assert.equal(
    reduceDemoState(completed, { title: '変更', type: 'rename-zine', zineId: 'zine-1' }),
    completed,
  );
  assert.equal(
    reduceDemoState(completed, {
      completedAtMs: noonJst + 2,
      type: 'complete-zine',
      zineId: 'zine-1',
    }),
    completed,
  );
  // Its photos stay protected after completion.
  assert.equal(
    reduceDemoState(completed, { photoId: 'photo-a', type: 'remove-photo' }),
    completed,
  );
});

test('persisted state survives a JSON round trip including strokes', () => {
  let state = reduceDemoState(stateWithZine(), { name: ' みのり ', type: 'set-profile-name' });
  state = reduceDemoState(state, {
    decoration: decorationWithStroke(),
    pageId: state.zines[0].pages[1].id,
    type: 'save-page-decoration',
    zineId: 'zine-1',
  });

  const restored = restoreDemoState(JSON.parse(JSON.stringify(state)));

  assert.deepEqual(restored, state);
  assert.equal(restored.profileName, 'みのり');
  assert.ok(Object.isFrozen(restored.zines[0].pages[1].decoration));
});

test('restoring untrusted data drops what cannot be trusted instead of repairing it', () => {
  assert.deepEqual(restoreDemoState(undefined), createInitialDemoState());
  assert.deepEqual(restoreDemoState({ version: 999 }), createInitialDemoState());

  const state = JSON.parse(JSON.stringify(stateWithZine()));
  const validPage = state.zines[0].pages[0];
  const restored = restoreDemoState({
    ...state,
    photos: [
      ...state.photos,
      state.photos[0],
      { id: 'no-uri', kind: 'theme', localDate: '2026-10-09', themeTitle: 'x', createdAtMs: 1 },
      { ...state.photos[0], id: 'bad-kind', kind: 'ranking' },
    ],
    profileName: 42,
    zines: [
      state.zines[0],
      { ...state.zines[0], id: 'zine-missing-photo', pages: [{ ...validPage, photoId: 'gone' }] },
      {
        ...state.zines[0],
        id: 'zine-bad-decoration',
        pages: [{ ...validPage, decoration: { doodleLayer: { strokes: 'x' }, bundledStickerPlacements: [] } }],
      },
      { ...state.zines[0], id: 'zine-bad-status', status: 'public' },
    ],
  });

  assert.deepEqual(
    restored.photos.map((photo) => photo.id),
    ['photo-a', 'photo-b'],
  );
  assert.deepEqual(
    restored.zines.map((zine) => zine.id),
    ['zine-1'],
  );
  assert.equal(restored.profileName, undefined);
});

test('reset returns to the empty first-run state', () => {
  assert.deepEqual(
    reduceDemoState(stateWithZine(), { type: 'reset' }),
    createInitialDemoState(),
  );
});

test('demo sources stay device-local and outside gated scope without guaranteeing render or browser behavior', async () => {
  const paths = [
    'src/demo/DemoApp.tsx',
    'src/demo/DemoEditor.tsx',
    'src/demo/DemoPageCanvas.tsx',
    'src/demo/demoState.ts',
    'src/demo/demoStorage.ts',
    'src/demo/photoSource.ts',
  ];
  const sources = (await Promise.all(paths.map((path) => readFile(path, 'utf8')))).join('\n');
  const appSource = await readFile('App.tsx', 'utf8');

  assert.doesNotMatch(
    sources,
    /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|supabase|https?:\/\//i,
  );
  assert.doesNotMatch(sources, /video|ranking|いいね|フォロワー|公開する/i);
  assert.match(sources, /サーバーには送信されません/);
  assert.match(appSource, /Platform\.OS === 'web' \? 'demo' : 'mock'/);
});

test('a saved Page image plan paints lines in creation order and Stickers in z-order at the output size', async () => {
  const { buildPageImagePlan, coverSourceRect, pageImageFileName } = await import('../src/demo/pageImage.ts');
  const { bundledStickerCatalog, createLocalBundledStickerPlacementId, createPageDecorationSnapshot } =
    await import('../src/stickers/stickerSchema.ts');
  const { createEmptyPageDoodleLayer } = await import('../src/doodle/strokeSchema.ts');
  const sticker = (sequence, zOrder, x) => ({
    placementId: createLocalBundledStickerPlacementId('plan', sequence),
    rotationDegrees: 30,
    scale: 2,
    stickerId: bundledStickerCatalog[2].stickerId,
    x,
    y: 0.5,
    zOrder,
  });
  const snapshot = createPageDecorationSnapshot({
    bundledStickerPlacements: [sticker(0, 0, 0.25), sticker(1, 1, 0.75)],
    doodleLayer: createEmptyPageDoodleLayer(),
  });
  const plan = buildPageImagePlan(snapshot, 1080);
  assert.equal(plan.width, 1080);
  assert.equal(plan.height, 1440);
  assert.deepEqual(plan.stickers.map((item) => item.x), [270, 810]);
  assert.equal(plan.stickers[0].y, 720);
  assert.equal(plan.stickers[0].rotationDegrees, 30);
  assert.ok(Math.abs(plan.stickers[0].scale - (2 * 1080 * 0.22) / 100) < 1e-9);
  assert.deepEqual(plan.strokePaths, []);
  assert.equal(buildPageImagePlan(snapshot, 0), undefined);

  assert.deepEqual(coverSourceRect(4000, 3000, 1080, 1440), { height: 3000, width: 2250, x: 875, y: 0 });
  assert.deepEqual(coverSourceRect(1000, 4000, 1080, 1440), {
    height: 1000 / (1080 / 1440),
    width: 1000,
    x: 0,
    y: (4000 - 1000 / (1080 / 1440)) / 2,
  });
  assert.equal(coverSourceRect(0, 10, 10, 10), undefined);
  assert.equal(pageImageFileName('  夏/休み: の*ZINE  ', 2), '夏 休み の ZINE-2.jpg');
  assert.equal(pageImageFileName('', 1), '7bam-1.jpg');
});
