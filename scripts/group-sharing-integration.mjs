// Group sharing integration check against the real Supabase project.
// Run only after the 20261010000000 migration is applied:
//   node scripts/group-sharing-integration.mjs
// Reads .env.local itself, signs in three anonymous users, and calls the SQL
// functions and tables directly. It never prints environment values and leaves
// itest- prefixed rows behind (no delete privilege exists by design).
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';

// A 1x1 JPEG.
const tinyJpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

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

const validDecoration = {
  ...emptyDecoration,
  doodleLayer: {
    ...emptyDecoration.doodleLayer,
    strokes: [
      {
        strokeId: 'local-doodle-stroke-itest-0',
        createdOrder: 0,
        points: [
          { order: 0, x: 0.1, y: 0.1 },
          { order: 1, x: 0.5, y: 0.6 },
        ],
      },
    ],
  },
};

async function readEnv() {
  const values = {};
  const source = await readFile('.env.local', 'utf8');
  for (const line of source.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || line.trimStart().startsWith('#')) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

let passed = 0;
let failed = 0;

async function check(name, run) {
  try {
    await run();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    // Only the assertion text is printed, never environment values.
    console.log(`not ok - ${name}`);
    console.log(`  ${String(error?.message ?? error).split('\n')[0]}`);
  }
}

async function signIn(url, key) {
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInAnonymously();
  assert.equal(error, null, 'anonymous sign-in failed');
  const boot = await client.rpc('bootstrap_user');
  assert.equal(boot.error, null, 'bootstrap_user failed');
  return { client, memberId: boot.data };
}

async function rpcOk(client, name, args = {}) {
  const { data, error } = await client.rpc(name, args);
  assert.equal(error, null, `${name} failed: ${error?.message}`);
  return data;
}

async function rpcFails(client, name, args, message) {
  const { error } = await client.rpc(name, args);
  assert.ok(error, `${name} should fail`);
  assert.equal(error.message, message, `${name} error message`);
}

async function selectRows(client, table, build = (query) => query) {
  const { data, error } = await build(client.from(table).select('*'));
  assert.equal(error, null, `select ${table} failed: ${error?.message}`);
  return data;
}

async function upload(client, path) {
  return client.storage
    .from('group-photos')
    .upload(path, tinyJpeg, { contentType: 'image/jpeg', upsert: false });
}

async function snapshot(client, table, groupId) {
  const rows = await selectRows(client, table, (query) =>
    query.eq('group_id', groupId),
  );
  return JSON.stringify(rows.map((row) => JSON.stringify(row)).sort());
}

const { EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_ANON_KEY: key } =
  await readEnv();
assert.ok(url && key, 'EXPO_PUBLIC_SUPABASE_URL / ANON_KEY missing in .env.local');

const a = await signIn(url, key);
const b = await signIn(url, key);
const c = await signIn(url, key);

const ctx = {};
const runId = randomUUID().slice(0, 8);

// 1. Group creation and read isolation.
await check('A creates a group and sees it in group_details', async () => {
  ctx.groupId = await rpcOk(a.client, 'create_group', {
    p_name: `itest-${runId}`,
    p_display_name: 'itest-a',
    p_timezone: 'Asia/Tokyo',
  });
  assert.match(ctx.groupId, /^[0-9a-f-]{36}$/);
  const rows = await selectRows(a.client, 'group_details');
  assert.ok(rows.some((row) => row.group_id === ctx.groupId));
});

await check('C sees zero rows in group_details, groups, group_members', async () => {
  for (const table of ['group_details', 'groups', 'group_members']) {
    assert.equal((await selectRows(c.client, table)).length, 0, table);
  }
});

// 2. Invites.
await check('A creates an invite and B claims it', async () => {
  ctx.token = await rpcOk(a.client, 'create_invite', { p_group_id: ctx.groupId });
  assert.equal(typeof ctx.token, 'string');
  const claimed = await rpcOk(b.client, 'claim_invite', {
    p_token: ctx.token,
    p_display_name: 'itest-b',
  });
  assert.equal(claimed, ctx.groupId);
});

await check('B sees the group and 2 members', async () => {
  const groups = await selectRows(b.client, 'group_details');
  assert.ok(groups.some((row) => row.group_id === ctx.groupId));
  const members = await selectRows(b.client, 'group_members', (query) =>
    query.eq('group_id', ctx.groupId),
  );
  assert.equal(members.length, 2);
});

await check('C claiming the same token fails with NOT_FOUND', async () => {
  await rpcFails(
    c.client,
    'claim_invite',
    { p_token: ctx.token, p_display_name: 'itest-c' },
    'NOT_FOUND',
  );
});

await check('a garbage token fails with NOT_FOUND', async () => {
  await rpcFails(
    c.client,
    'claim_invite',
    { p_token: 'not-a-real-token', p_display_name: 'itest-c' },
    'NOT_FOUND',
  );
});

await check('B claiming again is idempotent', async () => {
  const claimed = await rpcOk(b.client, 'claim_invite', {
    p_token: ctx.token,
    p_display_name: 'itest-b',
  });
  assert.equal(claimed, ctx.groupId);
});

// 3. Outsider cannot use Group functions.
await check('C is rejected by create_invite, group_today, create_post, create_zine', async () => {
  await rpcFails(c.client, 'create_invite', { p_group_id: ctx.groupId }, 'NOT_FOUND');
  await rpcFails(c.client, 'group_today', { p_group_id: ctx.groupId }, 'NOT_FOUND');
  await rpcFails(
    c.client,
    'create_post',
    { p_post_id: randomUUID(), p_group_id: ctx.groupId },
    'NOT_FOUND',
  );
  await rpcFails(
    c.client,
    'create_zine',
    {
      p_zine_id: randomUUID(),
      p_group_id: ctx.groupId,
      p_title: 'itest outsider',
      p_post_ids: [randomUUID()],
    },
    'NOT_FOUND',
  );
});

// 4. Direct writes are denied. Re-run later once posts / zines exist.
const directWriteTables = {
  posts: {
    insert: () => ({
      id: randomUUID(),
      group_id: ctx.groupId,
      group_local_date: '2026-10-10',
      author_id: a.memberId,
      kind: 'theme',
      object_path: `${ctx.groupId}/${randomUUID()}`,
    }),
    update: { kind: 'other' },
  },
  zines: {
    insert: () => ({
      id: randomUUID(),
      group_id: ctx.groupId,
      title: 'itest direct',
      created_by: a.memberId,
    }),
    update: { title: 'itest-hacked', status: 'completed' },
  },
  zine_pages: {
    insert: () => ({
      zine_id: ctx.zineId ?? randomUUID(),
      group_id: ctx.groupId,
      position: 8,
      post_id: ctx.postA1 ?? randomUUID(),
      decoration: {},
    }),
    update: { decoration: {} },
  },
  group_details: {
    insert: () => ({ group_id: ctx.groupId, name: 'itest-direct', timezone: 'UTC' }),
    update: { name: 'itest-hacked' },
  },
  group_members: {
    insert: () => ({
      group_id: ctx.groupId,
      member_id: c.memberId,
      display_name: 'itest-direct',
    }),
    update: { display_name: 'itest-hacked' },
  },
};

async function checkDirectWritesDenied() {
  for (const [table, spec] of Object.entries(directWriteTables)) {
    const before = await snapshot(a.client, table, ctx.groupId);

    const inserted = await a.client.from(table).insert(spec.insert()).select();
    assert.ok(
      inserted.error || (inserted.data ?? []).length === 0,
      `insert into ${table} must be denied`,
    );
    const updated = await a.client
      .from(table)
      .update(spec.update)
      .eq('group_id', ctx.groupId)
      .select();
    assert.ok(
      updated.error || (updated.data ?? []).length === 0,
      `update of ${table} must be denied`,
    );
    const deleted = await a.client
      .from(table)
      .delete()
      .eq('group_id', ctx.groupId)
      .select();
    assert.ok(
      deleted.error || (deleted.data ?? []).length === 0,
      `delete from ${table} must be denied`,
    );

    assert.equal(
      await snapshot(a.client, table, ctx.groupId),
      before,
      `${table} must be unchanged`,
    );
  }
}

await check('A direct insert / update / delete are denied on every table', checkDirectWritesDenied);

// 5. Storage and posts.
await check('C cannot upload into the Group path', async () => {
  const result = await upload(c.client, `${ctx.groupId}/${randomUUID()}`);
  assert.ok(result.error, 'upload must be denied');
});

await check('A cannot upload into another Group path', async () => {
  const result = await upload(a.client, `${randomUUID()}/${randomUUID()}`);
  assert.ok(result.error, 'upload must be denied');
});

await check('A uploads a JPEG to the Group path', async () => {
  ctx.postA1 = randomUUID();
  const result = await upload(a.client, `${ctx.groupId}/${ctx.postA1}`);
  assert.equal(result.error, null, 'upload failed');
});

await check('create_post without an uploaded object fails NOT_FOUND', async () => {
  await rpcFails(
    a.client,
    'create_post',
    { p_post_id: randomUUID(), p_group_id: ctx.groupId },
    'NOT_FOUND',
  );
});

await check('A create_post is a theme post with a server-computed local date', async () => {
  const post = await rpcOk(a.client, 'create_post', {
    p_post_id: ctx.postA1,
    p_group_id: ctx.groupId,
  });
  assert.equal(post.kind, 'theme');
  assert.match(post.group_local_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(
    post.group_local_date,
    await rpcOk(a.client, 'group_today', { p_group_id: ctx.groupId }),
  );
  ctx.postA1Row = post;
});

await check('create_post twice returns the same single row', async () => {
  const again = await rpcOk(a.client, 'create_post', {
    p_post_id: ctx.postA1,
    p_group_id: ctx.groupId,
  });
  assert.deepEqual(again, ctx.postA1Row);
  const rows = await selectRows(a.client, 'posts', (query) => query.eq('id', ctx.postA1));
  assert.equal(rows.length, 1);
});

await check("A's second post of the day is other", async () => {
  ctx.postA2 = randomUUID();
  const result = await upload(a.client, `${ctx.groupId}/${ctx.postA2}`);
  assert.equal(result.error, null, 'upload failed');
  const post = await rpcOk(a.client, 'create_post', {
    p_post_id: ctx.postA2,
    p_group_id: ctx.groupId,
  });
  assert.equal(post.kind, 'other');
});

await check("B's first post of the day is theme", async () => {
  ctx.postB1 = randomUUID();
  const result = await upload(b.client, `${ctx.groupId}/${ctx.postB1}`);
  assert.equal(result.error, null, 'upload failed');
  const post = await rpcOk(b.client, 'create_post', {
    p_post_id: ctx.postB1,
    p_group_id: ctx.groupId,
  });
  assert.equal(post.kind, 'theme');
});

await check('C cannot select posts or read the object', async () => {
  assert.equal((await selectRows(c.client, 'posts')).length, 0);
  const signed = await c.client.storage
    .from('group-photos')
    .createSignedUrl(`${ctx.groupId}/${ctx.postA1}`, 60);
  assert.ok(signed.error || !signed.data?.signedUrl, 'signed URL must be denied');
  const downloaded = await c.client.storage
    .from('group-photos')
    .download(`${ctx.groupId}/${ctx.postA1}`);
  assert.ok(downloaded.error, 'download must be denied');
});

await check("B can download A's object", async () => {
  const downloaded = await b.client.storage
    .from('group-photos')
    .download(`${ctx.groupId}/${ctx.postA1}`);
  assert.equal(downloaded.error, null, 'download failed');
  assert.ok(downloaded.data.size > 0);
});

// 6. ZINE creation.
await check('create_zine by A keeps the given page order', async () => {
  ctx.zineId = randomUUID();
  await rpcOk(a.client, 'create_zine', {
    p_zine_id: ctx.zineId,
    p_group_id: ctx.groupId,
    p_title: 'itest zine',
    p_post_ids: [ctx.postA2, ctx.postA1],
  });
  const zines = await selectRows(a.client, 'zines', (query) => query.eq('id', ctx.zineId));
  assert.equal(zines.length, 1);
  assert.equal(zines[0].status, 'editing');
  const pages = await selectRows(a.client, 'zine_pages', (query) =>
    query.eq('zine_id', ctx.zineId).order('position'),
  );
  assert.deepEqual(
    pages.map((page) => page.post_id),
    [ctx.postA2, ctx.postA1],
  );
  ctx.page1 = pages[0];
  ctx.page2 = pages[1];
});

await check('create_zine with an unknown post id fails', async () => {
  await rpcFails(
    a.client,
    'create_zine',
    {
      p_zine_id: randomUUID(),
      p_group_id: ctx.groupId,
      p_title: 'itest bad',
      p_post_ids: [ctx.postA1, randomUUID()],
    },
    'NOT_FOUND',
  );
});

await check('create_zine with 9 post ids fails INVALID_INPUT', async () => {
  await rpcFails(
    a.client,
    'create_zine',
    {
      p_zine_id: randomUUID(),
      p_group_id: ctx.groupId,
      p_title: 'itest many',
      p_post_ids: Array.from({ length: 9 }, () => randomUUID()),
    },
    'INVALID_INPUT',
  );
});

await check('C cannot select zines or zine_pages', async () => {
  assert.equal((await selectRows(c.client, 'zines')).length, 0);
  assert.equal((await selectRows(c.client, 'zine_pages')).length, 0);
});

await check('direct writes are still denied once posts and ZINEs exist', checkDirectWritesDenied);

// 7. Locks and saves.
await check('A acquires the page 1 lock', async () => {
  const lock = await rpcOk(a.client, 'acquire_page_lock', { p_page_id: ctx.page1.id });
  assert.equal(lock.acquired, true);
  ctx.rev1 = lock.revision;
});

await check('B cannot acquire page 1 but can acquire page 2', async () => {
  const blocked = await rpcOk(b.client, 'acquire_page_lock', { p_page_id: ctx.page1.id });
  assert.equal(blocked.acquired, false);
  const other = await rpcOk(b.client, 'acquire_page_lock', { p_page_id: ctx.page2.id });
  assert.equal(other.acquired, true);
});

await check('B save_page on page 1 reports lock-lost', async () => {
  const result = await rpcOk(b.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: ctx.rev1,
    p_decoration: emptyDecoration,
  });
  assert.equal(result.saved, false);
  assert.equal(result.reason, 'lock-lost');
});

await check('A save_page at a wrong revision reports stale-revision', async () => {
  const result = await rpcOk(a.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: ctx.rev1 + 5,
    p_decoration: emptyDecoration,
  });
  assert.equal(result.saved, false);
  assert.equal(result.reason, 'stale-revision');
});

await check('A save_page at the right revision increments it', async () => {
  const result = await rpcOk(a.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: ctx.rev1,
    p_decoration: validDecoration,
  });
  assert.equal(result.saved, true);
  assert.equal(result.revision, ctx.rev1 + 1);
  ctx.rev1 += 1;
});

await check('A save_page accepts a Page design and refuses a malformed one', async () => {
  const design = {
    frame: { height: 0.66, width: 0.8, x: 0.1, y: 0.07 },
    paper: 'white',
    style: 'mono',
    texts: [
      { align: 'left', band: 'none', color: 'black', rotation: 0, size: 0.045, text: 'TEST', x: 0.1, y: 0.79 },
    ],
    tone: 'mono',
  };
  const styled = await rpcOk(a.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: ctx.rev1,
    p_decoration: { ...validDecoration, design },
  });
  assert.equal(styled.saved, true);
  ctx.rev1 = styled.revision;
  await rpcFails(
    a.client,
    'save_page',
    {
      p_page_id: ctx.page1.id,
      p_expected_revision: ctx.rev1,
      p_decoration: { ...validDecoration, design: { ...design, paper: 'blue' } },
    },
    'INVALID_INPUT',
  );
  // Back to a Page without a design, as the checks below expect.
  const plain = await rpcOk(a.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: ctx.rev1,
    p_decoration: validDecoration,
  });
  assert.equal(plain.saved, true);
  ctx.rev1 = plain.revision;
});

await check('A save_page with a non-object jsonb fails INVALID_INPUT', async () => {
  await rpcFails(
    a.client,
    'save_page',
    { p_page_id: ctx.page1.id, p_expected_revision: ctx.rev1, p_decoration: [] },
    'INVALID_INPUT',
  );
});

await check('C acquire_page_lock and save_page fail NOT_FOUND', async () => {
  await rpcFails(c.client, 'acquire_page_lock', { p_page_id: ctx.page1.id }, 'NOT_FOUND');
  await rpcFails(
    c.client,
    'save_page',
    {
      p_page_id: ctx.page1.id,
      p_expected_revision: ctx.rev1,
      p_decoration: emptyDecoration,
    },
    'NOT_FOUND',
  );
});

// 8. Approvals.
async function zineRevision() {
  const rows = await selectRows(a.client, 'zines', (query) => query.eq('id', ctx.zineId));
  return rows[0].revision;
}

await check('approve_zine at a wrong revision reports stale-revision', async () => {
  ctx.zineRev = await zineRevision();
  const result = await rpcOk(a.client, 'approve_zine', {
    p_zine_id: ctx.zineId,
    p_zine_revision: ctx.zineRev + 7,
  });
  assert.equal(result.reason, 'stale-revision');
});

await check('A approves 1 of 2 while B still holds page 2', async () => {
  const result = await rpcOk(a.client, 'approve_zine', {
    p_zine_id: ctx.zineId,
    p_zine_revision: ctx.zineRev,
  });
  assert.equal(result.status, 'editing');
  assert.equal(result.approved, 1);
  assert.equal(result.required, 2);
  assert.equal(result.reason ?? null, null);
  await rpcOk(b.client, 'release_page_lock', { p_page_id: ctx.page2.id });
});

await check('a page save invalidates approvals and changes the revision', async () => {
  const lock = await rpcOk(a.client, 'acquire_page_lock', { p_page_id: ctx.page1.id });
  assert.equal(lock.acquired, true);
  const saved = await rpcOk(a.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: lock.revision,
    p_decoration: emptyDecoration,
  });
  assert.equal(saved.saved, true);
  const approvals = await selectRows(a.client, 'zine_approvals', (query) =>
    query.eq('zine_id', ctx.zineId),
  );
  assert.equal(approvals.length, 0);
  const next = await zineRevision();
  assert.notEqual(next, ctx.zineRev);
  ctx.zineRev = next;
  await rpcOk(a.client, 'release_page_lock', { p_page_id: ctx.page1.id });
});

await check('A and B approving the new revision completes the ZINE', async () => {
  const first = await rpcOk(a.client, 'approve_zine', {
    p_zine_id: ctx.zineId,
    p_zine_revision: ctx.zineRev,
  });
  assert.equal(first.status, 'editing');
  const second = await rpcOk(b.client, 'approve_zine', {
    p_zine_id: ctx.zineId,
    p_zine_revision: ctx.zineRev,
  });
  assert.equal(second.status, 'completed');
  assert.equal(second.approved, 2);
});

await check('a completed ZINE rejects locks and saves', async () => {
  const lock = await rpcOk(a.client, 'acquire_page_lock', { p_page_id: ctx.page1.id });
  assert.equal(lock.acquired, false);
  const saved = await rpcOk(a.client, 'save_page', {
    p_page_id: ctx.page1.id,
    p_expected_revision: lock.revision,
    p_decoration: emptyDecoration,
  });
  assert.equal(saved.saved, false);
  assert.equal(saved.reason, 'completed');
});

// 9. Outsider cannot approve.
await check('C approve_zine fails NOT_FOUND', async () => {
  await rpcFails(
    c.client,
    'approve_zine',
    { p_zine_id: ctx.zineId, p_zine_revision: ctx.zineRev },
    'NOT_FOUND',
  );
});

// ---------------------------------------------------------------------------
// Member icon
// ---------------------------------------------------------------------------

await check('A sets an uploaded photo as their icon and B can see it', async () => {
  ctx.avatarA = randomUUID();
  const path = `${ctx.groupId}/${ctx.avatarA}`;
  const uploaded = await upload(a.client, path);
  assert.equal(uploaded.error, null, 'upload failed');
  assert.equal(
    await rpcOk(a.client, 'set_member_avatar', { p_group_id: ctx.groupId, p_avatar_id: ctx.avatarA }),
    path,
  );
  const rows = await selectRows(b.client, 'group_members', (query) => query.eq('group_id', ctx.groupId));
  assert.equal(rows.filter((row) => row.avatar_path === path).length, 1);
  assert.equal(rows.filter((row) => row.avatar_path !== null).length, 1, 'only A has an icon');
  const download = await b.client.storage.from('group-photos').download(path);
  assert.equal(download.error, null, 'B could not read the icon');
});

await check('set_member_avatar refuses a missing object, a post photo, and an outsider', async () => {
  await rpcFails(
    a.client,
    'set_member_avatar',
    { p_group_id: ctx.groupId, p_avatar_id: randomUUID() },
    'NOT_FOUND',
  );
  await rpcFails(
    a.client,
    'set_member_avatar',
    { p_group_id: ctx.groupId, p_avatar_id: ctx.postA1 },
    'INVALID_INPUT',
  );
  await rpcFails(
    c.client,
    'set_member_avatar',
    { p_group_id: ctx.groupId, p_avatar_id: ctx.avatarA },
    'NOT_FOUND',
  );
  const denied = await a.client
    .from('group_members')
    .update({ avatar_path: null })
    .eq('group_id', ctx.groupId)
    .select();
  assert.ok(denied.error || (denied.data ?? []).length === 0, 'direct update was not denied');
});

await check('C cannot read the icon; A can clear it', async () => {
  const path = `${ctx.groupId}/${ctx.avatarA}`;
  const download = await c.client.storage.from('group-photos').download(path);
  assert.ok(download.error, 'outsider read the icon');
  assert.equal(
    await rpcOk(a.client, 'set_member_avatar', { p_group_id: ctx.groupId, p_avatar_id: null }),
    null,
  );
  const rows = await selectRows(a.client, 'group_members', (query) => query.eq('group_id', ctx.groupId));
  assert.ok(rows.every((row) => row.avatar_path === null));
});

// ---------------------------------------------------------------------------
// Post removal and ZINE rename
// ---------------------------------------------------------------------------

await check('B takes back an unused post; it disappears for A; A cannot remove B posts', async () => {
  ctx.spare = randomUUID();
  const uploaded = await upload(b.client, `${ctx.groupId}/${ctx.spare}`);
  assert.equal(uploaded.error, null, 'upload failed');
  await rpcOk(b.client, 'create_post', { p_post_id: ctx.spare, p_group_id: ctx.groupId });
  await rpcFails(a.client, 'remove_post', { p_post_id: ctx.spare }, 'NOT_FOUND');
  await rpcFails(c.client, 'remove_post', { p_post_id: ctx.spare }, 'NOT_FOUND');
  await rpcOk(b.client, 'remove_post', { p_post_id: ctx.spare });
  await rpcOk(b.client, 'remove_post', { p_post_id: ctx.spare });
  const seen = await selectRows(a.client, 'posts', (query) => query.eq('id', ctx.spare));
  assert.equal(seen.length, 0);
});

await check('a post used by a ZINE cannot be removed, and a removed post cannot become a Page', async () => {
  await rpcFails(a.client, 'remove_post', { p_post_id: ctx.postA1 }, 'INVALID_INPUT');
  await rpcFails(
    a.client,
    'create_zine',
    { p_zine_id: randomUUID(), p_group_id: ctx.groupId, p_title: 'x', p_post_ids: [ctx.spare] },
    'NOT_FOUND',
  );
});

await check('rename_zine works on an editing ZINE only and withdraws approvals', async () => {
  const zineId = randomUUID();
  await rpcOk(a.client, 'create_zine', {
    p_zine_id: zineId,
    p_group_id: ctx.groupId,
    p_title: 'なまえ',
    p_post_ids: [ctx.postA1],
  });
  await rpcOk(a.client, 'approve_zine', { p_zine_id: zineId, p_zine_revision: 1 });
  assert.equal(await rpcOk(b.client, 'rename_zine', { p_zine_id: zineId, p_title: 'あたらしい名前' }), 2);
  const approvals = await selectRows(a.client, 'zine_approvals', (query) => query.eq('zine_id', zineId));
  assert.equal(approvals.length, 0);
  await rpcFails(c.client, 'rename_zine', { p_zine_id: zineId, p_title: 'x' }, 'NOT_FOUND');
  await rpcFails(a.client, 'rename_zine', { p_zine_id: ctx.zineId, p_title: 'x' }, 'INVALID_INPUT');
});

// ---------------------------------------------------------------------------
// Theme slots, captions, notifications
// ---------------------------------------------------------------------------

await check('group_clock names the slot; a captioned post keeps its caption; outsiders get nothing', async () => {
  const clock = await rpcOk(a.client, 'group_clock', { p_group_id: ctx.groupId });
  assert.match(clock.local_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok([1, 2, 3].includes(clock.slot));
  await rpcFails(c.client, 'group_clock', { p_group_id: ctx.groupId }, 'NOT_FOUND');
  const postId = randomUUID();
  const uploaded = await upload(a.client, `${ctx.groupId}/${postId}`);
  assert.equal(uploaded.error, null, 'upload failed');
  await rpcFails(
    a.client,
    'create_post',
    { p_post_id: postId, p_group_id: ctx.groupId, p_caption: 'あ'.repeat(81) },
    'INVALID_INPUT',
  );
  const post = await rpcOk(a.client, 'create_post', {
    p_post_id: postId,
    p_group_id: ctx.groupId,
    p_caption: '  ひとこと  そえる ',
  });
  assert.equal(post.caption, 'ひとこと そえる');
  assert.equal(post.kind === 'theme', post.theme_slot !== null);
});

await check('notifications reach the other Member only and cannot be read directly', async () => {
  const forB = await rpcOk(b.client, 'list_notifications');
  assert.ok(Array.isArray(forB) && forB.some((item) => item.kind === 'post' && item.actor_name));
  assert.ok(forB.some((item) => item.kind === 'zine_completed'));
  const forC = await rpcOk(c.client, 'list_notifications');
  assert.deepEqual(forC, []);
  const direct = await a.client.from('notifications').select('id');
  assert.ok(direct.error || (direct.data ?? []).length === 0, 'direct read was not denied');
  await rpcOk(b.client, 'mark_notifications_read');
  const after = await rpcOk(b.client, 'list_notifications');
  assert.ok(after.every((item) => item.read === true));
  const forA = await rpcOk(a.client, 'list_notifications');
  assert.ok(forA.some((item) => item.read === false), 'A lost their unread state');
});

// ---------------------------------------------------------------------------
// Group icon, adding photos to a ZINE, reactions, one profile per person
// ---------------------------------------------------------------------------

async function freshPost(member) {
  const postId = randomUUID();
  const uploaded = await upload(member.client, `${ctx.groupId}/${postId}`);
  assert.equal(uploaded.error, null, 'upload failed');
  await rpcOk(member.client, 'create_post', { p_post_id: postId, p_group_id: ctx.groupId });
  return postId;
}

await check('any Member sets the Group icon; outsiders and post photos are refused', async () => {
  const iconId = randomUUID();
  const uploaded = await upload(b.client, `${ctx.groupId}/${iconId}`);
  assert.equal(uploaded.error, null, 'upload failed');
  const path = await rpcOk(b.client, 'set_group_icon', { p_group_id: ctx.groupId, p_icon_id: iconId });
  assert.equal(path, `${ctx.groupId}/${iconId}`);
  const seen = await selectRows(a.client, 'group_details', (query) => query.eq('group_id', ctx.groupId));
  assert.equal(seen[0].icon_path, path);
  await rpcFails(c.client, 'set_group_icon', { p_group_id: ctx.groupId, p_icon_id: iconId }, 'NOT_FOUND');
  const postId = await freshPost(b);
  await rpcFails(a.client, 'set_group_icon', { p_group_id: ctx.groupId, p_icon_id: postId }, 'INVALID_INPUT');
  ctx.sparePostId = postId;
});

await check('photos are added to an editing ZINE in order; approvals are withdrawn', async () => {
  const first = await freshPost(b);
  const second = await freshPost(b);
  const zineId = randomUUID();
  await rpcOk(a.client, 'create_zine', {
    p_zine_id: zineId,
    p_group_id: ctx.groupId,
    p_title: `add ${runId}`,
    p_post_ids: [ctx.sparePostId],
  });
  await rpcOk(a.client, 'approve_zine', { p_zine_id: zineId, p_zine_revision: 1 });
  const revision = await rpcOk(b.client, 'add_zine_pages', { p_zine_id: zineId, p_post_ids: [first, second] });
  assert.equal(revision, 2);
  const pages = await selectRows(a.client, 'zine_pages', (query) =>
    query.eq('zine_id', zineId).order('position'),
  );
  assert.deepEqual(pages.map((page) => page.post_id), [ctx.sparePostId, first, second]);
  const approvals = await selectRows(a.client, 'zine_approvals', (query) => query.eq('zine_id', zineId));
  assert.equal(approvals.length, 0);
  await rpcFails(a.client, 'add_zine_pages', { p_zine_id: zineId, p_post_ids: [first] }, 'INVALID_INPUT');
  await rpcFails(c.client, 'add_zine_pages', { p_zine_id: zineId, p_post_ids: [first] }, 'NOT_FOUND');
  ctx.reactPostId = first;
});

await check('one reaction per Member per post; the author is told; outsiders see nothing', async () => {
  const heart = String.fromCodePoint(0x2764, 0xfe0f);
  const fire = String.fromCodePoint(0x1f525);
  await rpcOk(a.client, 'set_post_reaction', { p_post_id: ctx.reactPostId, p_emoji: heart });
  await rpcOk(a.client, 'set_post_reaction', { p_post_id: ctx.reactPostId, p_emoji: fire });
  const rows = await selectRows(b.client, 'post_reactions', (query) => query.eq('post_id', ctx.reactPostId));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].emoji, fire);
  assert.equal(rows[0].member_id, a.memberId);
  await rpcFails(a.client, 'set_post_reaction', { p_post_id: ctx.reactPostId, p_emoji: 'x' }, 'INVALID_INPUT');
  await rpcFails(c.client, 'set_post_reaction', { p_post_id: ctx.reactPostId, p_emoji: heart }, 'NOT_FOUND');
  const forC = await c.client.from('post_reactions').select('*');
  assert.ok(forC.error || (forC.data ?? []).length === 0, 'an outsider saw reactions');
  const direct = await a.client
    .from('post_reactions')
    .insert({ post_id: ctx.reactPostId, member_id: a.memberId, group_id: ctx.groupId, emoji: heart });
  assert.ok(direct.error, 'a direct reaction write was not denied');
  const forB = await rpcOk(b.client, 'list_notifications');
  assert.equal(forB.filter((item) => item.kind === 'reaction' && item.post_id === ctx.reactPostId).length, 1);
  await rpcOk(a.client, 'set_post_reaction', { p_post_id: ctx.reactPostId, p_emoji: null });
  const after = await selectRows(b.client, 'post_reactions', (query) => query.eq('post_id', ctx.reactPostId));
  assert.equal(after.length, 0);
});

await check('the profile name and icon are the same in every Group of a person', async () => {
  const before = await rpcOk(a.client, 'get_profile');
  assert.ok(before.display_name, 'A has no profile');
  const second = await rpcOk(a.client, 'create_group', {
    p_name: `second ${runId}`,
    p_display_name: 'べつの名前',
    p_timezone: 'Asia/Tokyo',
  });
  const mine = async () =>
    (await selectRows(a.client, 'group_members', (query) => query.eq('member_id', a.memberId)));
  assert.deepEqual([...new Set((await mine()).map((row) => row.display_name))], [before.display_name]);

  const renamed = await rpcOk(a.client, 'set_profile_name', { p_display_name: `  名前  ${runId} ` });
  assert.equal(renamed, `名前 ${runId}`);
  assert.deepEqual([...new Set((await mine()).map((row) => row.display_name))], [renamed]);
  const seenByB = await selectRows(b.client, 'group_members', (query) =>
    query.eq('group_id', ctx.groupId).eq('member_id', a.memberId),
  );
  assert.equal(seenByB[0].display_name, renamed);
  await rpcFails(a.client, 'set_profile_name', { p_display_name: '   ' }, 'INVALID_INPUT');

  const avatarId = randomUUID();
  const path = `${a.memberId}/${avatarId}`;
  assert.equal((await upload(a.client, path)).error, null, 'upload into the own folder failed');
  assert.notEqual((await upload(b.client, `${a.memberId}/${randomUUID()}`)).error, null, 'B uploaded into the folder of A');
  assert.equal(await rpcOk(a.client, 'set_profile_avatar', { p_avatar_id: avatarId }), path);
  const rows = await mine();
  assert.ok(rows.length >= 2 && rows.every((row) => row.avatar_path === path));
  assert.ok(rows.some((row) => row.group_id === second));
  const forB = await b.client.storage.from('group-photos').download(path);
  assert.equal(forB.error, null, 'B could not read the icon of A');
  const forC = await c.client.storage.from('group-photos').download(path);
  assert.notEqual(forC.error, null, 'an outsider read the icon');
  const direct = await a.client.from('profiles').select('*');
  assert.ok(direct.error || (direct.data ?? []).length === 0, 'profiles were readable directly');
  assert.equal(await rpcOk(c.client, 'get_profile'), null);
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
