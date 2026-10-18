import assert from 'node:assert/strict';
import test from 'node:test';

import { createPageDoodleLayer } from '../src/doodle/strokeSchema.ts';
import { mapPostLayer, mapSavePostLayerResult } from '../src/group/groupApiMapping.ts';
import { createFakeGroupApi } from '../src/group/groupApiFake.ts';
import { hasOwnLayer, isEmptyLayer, layersOnPost, layersUnder } from '../src/group/postLayers.ts';

const post = '7b000000-0000-4000-8000-0000000000aa';
const other = '7b000000-0000-4000-8000-0000000000bb';
const me = '7b000000-0000-4000-8000-000000000001';
const you = '7b000000-0000-4000-8000-000000000002';
const them = '7b000000-0000-4000-8000-000000000003';

const stroke = (id) => ({
  createdOrder: 0,
  points: [
    { order: 0, x: 0.1, y: 0.1 },
    { order: 1, x: 0.2, y: 0.2 },
  ],
  strokeId: `local-doodle-stroke-${id}`,
});
const decoration = (strokes) => ({
  bundledStickerPlacements: [],
  doodleLayer: createPageDoodleLayer(strokes.map(stroke)),
});
const layer = (postId, memberId, createdAt, strokes) => ({
  createdAt,
  decoration: decoration(strokes),
  memberId,
  postId,
  revision: 1,
});

test('layers are stacked oldest first, and empty ones draw nothing', () => {
  const layers = [
    layer(post, you, '2026-10-18T10:05:00Z', ['b']),
    layer(post, me, '2026-10-18T10:01:00Z', ['a']),
    layer(post, them, '2026-10-18T10:03:00Z', []),
    layer(other, them, '2026-10-18T10:00:00Z', ['c']),
  ];
  assert.deepEqual(
    layersOnPost(layers, post).map((item) => item.doodleLayer.strokes[0].strokeId),
    ['local-doodle-stroke-a', 'local-doodle-stroke-b'],
  );
  assert.deepEqual(
    layersUnder(layers, post, me).map((item) => item.doodleLayer.strokes[0].strokeId),
    ['local-doodle-stroke-b'],
  );
  assert.equal(hasOwnLayer(layers, post, me), true);
  assert.equal(hasOwnLayer(layers, post, them), false);
  assert.equal(isEmptyLayer(decoration([])), true);
});

test('the app reads layer rows and save results, and refuses a layer with a design', () => {
  const row = {
    created_at: '2026-10-18T10:00:00+00:00',
    decoration: decoration(['a']),
    group_id: '7b000000-0000-4000-8000-0000000000cc',
    member_id: me,
    post_id: post,
    revision: 2,
    updated_at: '2026-10-18T10:00:00+00:00',
  };
  assert.equal(mapPostLayer(row)?.revision, 2);
  assert.equal(
    mapPostLayer({ ...row, decoration: { ...decoration(['a']), design: { frame: {}, paper: 'white', texts: [], tone: 'color' } } }),
    undefined,
  );
  assert.equal(mapPostLayer({ ...row, revision: 0 }), undefined);
  assert.deepEqual(mapSavePostLayerResult({ revision: 0, saved: false }), { revision: 0, saved: false });
  assert.equal(mapSavePostLayerResult({ revision: 1, saved: true }), undefined);
  assert.equal(
    mapSavePostLayerResult({ decoration: decoration(['a']), revision: 3, saved: true })?.revision,
    3,
  );
});

test('the fake keeps one layer per Member and refuses a stale save', async () => {
  const api = createFakeGroupApi({ autoApproveMs: 0, createPhoto: () => 'data:image/jpeg;base64,/9j/', delayMs: 0 });
  const [group] = await api.listGroups();
  const posts = await api.listPosts(group.id);
  const target = posts[0];
  const before = (await api.listPostLayers(group.id)).filter((item) => item.postId === target.id).length;

  const first = await api.savePostLayer(target.id, 0, decoration(['a']));
  assert.deepEqual([first.saved, first.revision], [true, 1]);
  const stale = await api.savePostLayer(target.id, 0, decoration(['a', 'b']));
  assert.deepEqual([stale.saved, stale.revision], [false, 1]);
  assert.equal(stale.decoration.doodleLayer.strokes.length, 1);
  const retry = await api.savePostLayer(target.id, 0, decoration(['a']));
  assert.deepEqual([retry.saved, retry.revision], [true, 1]);
  const second = await api.savePostLayer(target.id, 1, decoration(['a', 'b']));
  assert.equal(second.revision, 2);

  const after = (await api.listPostLayers(group.id)).filter((item) => item.postId === target.id);
  assert.equal(after.length, before + 1);
  await assert.rejects(
    api.savePostLayer(target.id, 2, { ...decoration([]), design: {} }),
    (error) => error.code === 'INVALID_INPUT',
  );
  await assert.rejects(
    api.savePostLayer('7b000000-0000-4000-8000-00000000ffff', 0, decoration([])),
    (error) => error.code === 'NOT_FOUND',
  );
});
