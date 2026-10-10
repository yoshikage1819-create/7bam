// Dry run of the migrations and the Group sharing rules on an in-process
// Postgres (PGlite), with minimal stand-ins for the Supabase auth and storage
// schemas. It needs no Docker, no network, and touches no Supabase project.
//
// PGlite is deliberately not a project dependency. Install it for one run:
//   npm install --no-save @electric-sql/pglite
//   node scripts/migration-dry-run.mjs
//
// This catches SQL errors and rule mistakes before `supabase db push`. It is
// not a substitute for the real project: Supabase Auth, Storage, PostgREST,
// and the real RLS on storage.objects are not exercised here.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

let PGlite;
try {
  // eslint-disable-next-line import/no-unresolved -- installed on demand, see above
  ({ PGlite } = await import('@electric-sql/pglite'));
} catch {
  console.error('PGlite is not installed. Run: npm install --no-save @electric-sql/pglite');
  process.exit(1);
}

const root = process.argv[2] ?? '.';
const db = new PGlite();

await db.exec(`
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), is_anonymous boolean DEFAULT true);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
    $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (
    id text PRIMARY KEY, name text NOT NULL, public boolean DEFAULT false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  CREATE TABLE storage.objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets(id),
    name text, owner uuid, created_at timestamptz DEFAULT now(), UNIQUE (bucket_id, name)
  );
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS
    $$ SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
  GRANT SELECT, INSERT ON storage.objects TO authenticated;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
`);

const dir = join(root, 'supabase', 'migrations');
for (const file of readdirSync(dir).sort()) {
  try {
    await db.exec(readFileSync(join(dir, file), 'utf8'));
    console.log(`applied  ${file}`);
  } catch (error) {
    console.log(`FAILED   ${file}\n  ${error.message}`);
    if (error.position) {
      const sql = readFileSync(join(dir, file), 'utf8');
      const line = sql.slice(0, Number(error.position)).split('\n').length;
      console.log(`  near line ${line}`);
    }
    process.exit(1);
  }
}

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${detail}`}`);
};

const users = {};
for (const name of ['a', 'b', 'c']) {
  users[name] = (await db.query('INSERT INTO auth.users DEFAULT VALUES RETURNING id')).rows[0].id;
}

// Runs one statement the way PostgREST would for a signed-in user.
async function as(name, sql, params = []) {
  await db.exec(`RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${users[name]}', false); SET ROLE authenticated;`);
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (error) {
    return { error: error.message };
  } finally {
    await db.exec('RESET ROLE');
  }
}
const one = (result) => (result.rows ? Object.values(result.rows[0] ?? {})[0] : undefined);

for (const name of ['a', 'b', 'c']) {
  const r = await as(name, 'SELECT public.bootstrap_user()');
  check(`bootstrap_user ${name}`, !r.error, r.error);
}

const g = await as('a', `SELECT public.create_group('放課後クラブ', 'あ', 'Asia/Tokyo')`);
check('create_group', !g.error, g.error);
const groupId = one(g);

const badTz = await as('a', `SELECT public.create_group('x', 'あ', 'Not/AZone')`);
check('create_group rejects unknown timezone', /INVALID_INPUT/.test(badTz.error ?? ''), badTz.error);

const inv = await as('a', 'SELECT public.create_invite($1)', [groupId]);
check('create_invite', !inv.error && /^[0-9a-f]{64}$/.test(one(inv) ?? ''), inv.error);
const token = one(inv);

const outsiderInvite = await as('c', 'SELECT public.create_invite($1)', [groupId]);
check('outsider cannot create invite', /NOT_FOUND/.test(outsiderInvite.error ?? ''), outsiderInvite.error);

const claim = await as('b', 'SELECT public.claim_invite($1, $2)', [token, 'び']);
check('claim_invite', !claim.error && one(claim) === groupId, claim.error);
const reclaim = await as('c', 'SELECT public.claim_invite($1, $2)', [token, 'し']);
check('invite is single use', /NOT_FOUND/.test(reclaim.error ?? ''), reclaim.error);

const seenA = await as('a', 'SELECT count(*)::int FROM public.group_members WHERE group_id = $1', [groupId]);
check('member sees 2 members', one(seenA) === 2, JSON.stringify(seenA));
const seenC = await as('c', 'SELECT count(*)::int FROM public.group_members');
check('outsider sees 0 members', one(seenC) === 0, JSON.stringify(seenC));
const groupsC = await as('c', 'SELECT count(*)::int FROM public.group_details');
check('outsider sees 0 groups', one(groupsC) === 0, JSON.stringify(groupsC));

const today = await as('a', 'SELECT public.group_today($1)', [groupId]);
check('group_today', !today.error, today.error);

// Posts: the object must exist first.
const postIds = [];
for (const [who, n] of [['a', 0], ['b', 1], ['a', 2]]) {
  const postId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
  const missing = n === 0 ? await as(who, 'SELECT public.create_post($1, $2)', [postId, groupId]) : undefined;
  if (missing) check('create_post without object is refused', /NOT_FOUND/.test(missing.error ?? ''), missing.error);
  const up = await as(who, `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${groupId}/${postId}`]);
  check(`storage insert by member ${who}`, !up.error, up.error);
  const post = await as(who, 'SELECT public.create_post($1, $2)', [postId, groupId]);
  check(`create_post ${n}`, !post.error, post.error);
  postIds.push(postId);
}
const kinds = await as('a', 'SELECT kind FROM public.posts WHERE group_id = $1 ORDER BY created_at, id', [groupId]);
check('first post of the day is theme, later one is other',
  JSON.stringify((kinds.rows ?? []).map((r) => r.kind).sort()) === JSON.stringify(['other', 'theme', 'theme']),
  JSON.stringify(kinds));

const outsiderUpload = await as('c', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${groupId}/${users.c}`]);
check('outsider cannot upload into the group folder', Boolean(outsiderUpload.error), 'insert succeeded');
const outsiderObjects = await as('c', `SELECT count(*)::int FROM storage.objects`);
check('outsider sees 0 objects', one(outsiderObjects) === 0, JSON.stringify(outsiderObjects));
const outsiderPosts = await as('c', 'SELECT count(*)::int FROM public.posts');
check('outsider sees 0 posts', one(outsiderPosts) === 0, JSON.stringify(outsiderPosts));
const directInsert = await as('a', `INSERT INTO public.posts (id, group_id) VALUES (gen_random_uuid(), $1)`, [groupId]);
check('direct insert into posts is refused', Boolean(directInsert.error), 'insert succeeded');

const zineId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
const zine = await as('a', 'SELECT public.create_zine($1, $2, $3, $4)', [zineId, groupId, 'テストZINE', [postIds[0], postIds[1]]]);
check('create_zine', !zine.error, zine.error);
const outsiderZine = await as('c', 'SELECT public.create_zine($1, $2, $3, $4)', [(await db.query('SELECT gen_random_uuid() AS id')).rows[0].id, groupId, 'x', [postIds[0]]]);
check('outsider cannot create zine', /NOT_FOUND/.test(outsiderZine.error ?? ''), outsiderZine.error);

const pages = await as('a', 'SELECT id, revision FROM public.zine_pages WHERE zine_id = $1 ORDER BY position', [zineId]);
check('zine has 2 pages', (pages.rows ?? []).length === 2, JSON.stringify(pages));
const pageId = pages.rows?.[0]?.id;

const lockA = await as('a', 'SELECT public.acquire_page_lock($1) AS r', [pageId]);
check('A acquires lock', lockA.rows?.[0]?.r?.acquired === true, JSON.stringify(lockA));
const lockB = await as('b', 'SELECT public.acquire_page_lock($1) AS r', [pageId]);
check('B is refused while A holds the lock', lockB.rows?.[0]?.r?.acquired === false, JSON.stringify(lockB));
const lockC = await as('c', 'SELECT public.acquire_page_lock($1) AS r', [pageId]);
check('outsider cannot lock', /NOT_FOUND/.test(lockC.error ?? ''), lockC.error);

const empty = '{"bundledStickerPlacements":[],"doodleLayer":{"schemaVersion":1,"coordinateSpace":"page-normalized-top-left-v1","fixedPenVersion":"beta-fixed-pen-v1","styleToken":"doodle-fixed-pen-v1","strokes":[]}}';
const approveWhileLocked = await as('b', 'SELECT public.approve_zine($1, 1) AS r', [zineId]);
check('approval is not blocked by another member holding a lock', approveWhileLocked.rows?.[0]?.r?.reason == null && approveWhileLocked.rows?.[0]?.r?.approved === 1, JSON.stringify(approveWhileLocked));

const saveB = await as('b', 'SELECT public.save_page($1, 1, $2::jsonb) AS r', [pageId, empty]);
check('B cannot save without the lock', saveB.rows?.[0]?.r?.saved === false, JSON.stringify(saveB));
const saveStale = await as('a', 'SELECT public.save_page($1, 99, $2::jsonb) AS r', [pageId, empty]);
check('stale revision is refused', saveStale.rows?.[0]?.r?.reason === 'stale-revision', JSON.stringify(saveStale));
const saveA = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, lockA.rows?.[0]?.r?.revision, empty]);
check('A saves', saveA.rows?.[0]?.r?.saved === true, JSON.stringify(saveA));
const bad = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, saveA.rows?.[0]?.r?.revision, '{"x":1}']);
check('malformed decoration is refused', /INVALID_INPUT/.test(bad.error ?? ''), JSON.stringify(bad));
const directUpdate = await as('a', `UPDATE public.zine_pages SET decoration = '{}'::jsonb WHERE id = $1`, [pageId]);
check('direct page update is refused', Boolean(directUpdate.error), 'update succeeded');

await db.exec(`UPDATE public.zine_pages SET lock_expires_at = now() - interval '5 minutes' WHERE id = '${pageId}'`);
const rv = (await as('a', 'SELECT revision FROM public.zine_pages WHERE id = $1', [pageId])).rows[0].revision;
const lateSave = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, rv, empty]);
check('own expired lease can still save', lateSave.rows?.[0]?.r?.saved === true, JSON.stringify(lateSave));
await db.exec(`UPDATE public.zine_pages SET lock_expires_at = now() - interval '5 minutes' WHERE id = '${pageId}'`);
const takeover = await as('b', 'SELECT public.acquire_page_lock($1) AS r', [pageId]);
check('B takes over an expired lock', takeover.rows?.[0]?.r?.acquired === true, JSON.stringify(takeover));
const afterTakeover = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, takeover.rows?.[0]?.r?.revision, empty]);
check('A cannot save after the takeover', afterTakeover.rows?.[0]?.r?.reason === 'lock-lost', JSON.stringify(afterTakeover));
await as('b', 'SELECT public.release_page_lock($1)', [pageId]);
const rel = await as('a', 'SELECT public.release_page_lock($1)', [pageId]);
check('release lock', !rel.error, rel.error);

const z = await as('a', 'SELECT revision, status FROM public.zines WHERE id = $1', [zineId]);
const revision = z.rows?.[0]?.revision;
const staleApprove = await as('a', 'SELECT public.approve_zine($1, $2) AS r', [zineId, revision - 1]);
check('approving an old revision is refused', staleApprove.rows?.[0]?.r?.reason === 'stale-revision', JSON.stringify(staleApprove));
const outsiderApprove = await as('c', 'SELECT public.approve_zine($1, $2) AS r', [zineId, revision]);
check('outsider cannot approve', /NOT_FOUND/.test(outsiderApprove.error ?? ''), outsiderApprove.error);
const ap1 = await as('a', 'SELECT public.approve_zine($1, $2) AS r', [zineId, revision]);
check('first approval keeps editing', ap1.rows?.[0]?.r?.status === 'editing' && ap1.rows?.[0]?.r?.approved === 1, JSON.stringify(ap1));
const ap2 = await as('b', 'SELECT public.approve_zine($1, $2) AS r', [zineId, revision]);
check('all approvals complete the zine', ap2.rows?.[0]?.r?.status === 'completed', JSON.stringify(ap2));
const lockDone = await as('a', 'SELECT public.acquire_page_lock($1) AS r', [pageId]);
check('completed zine cannot be locked', lockDone.rows?.[0]?.r?.acquired === false, JSON.stringify(lockDone));

const anon = await (async () => {
  await db.exec(`RESET ROLE; SELECT set_config('request.jwt.claim.sub', '', false); SET ROLE anon;`);
  try {
    await db.query('SELECT public.bootstrap_user()');
    return 'allowed';
  } catch (error) {
    return error.message;
  } finally {
    await db.exec('RESET ROLE');
  }
})();
check('anon role cannot call write functions', anon !== 'allowed', anon);

// Member icon: own row only, object must exist in the Group folder, never a post photo.
const avatarId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
const avatarPath = `${groupId}/${avatarId}`;
const noObject = await as('a', 'SELECT public.set_member_avatar($1, $2)', [groupId, avatarId]);
check('icon needs an uploaded object', /NOT_FOUND/.test(noObject.error ?? ''), JSON.stringify(noObject));
await as('a', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [avatarPath]);
const setIcon = await as('a', 'SELECT public.set_member_avatar($1, $2) AS r', [groupId, avatarId]);
check('member sets their icon', setIcon.rows?.[0]?.r === avatarPath, JSON.stringify(setIcon));
const iconRows = await as('b', 'SELECT member_id, avatar_path FROM public.group_members WHERE group_id = $1', [groupId]);
check(
  'only that member has the icon, and the other member can see it',
  (iconRows.rows ?? []).filter((row) => row.avatar_path === avatarPath).length === 1 &&
    (iconRows.rows ?? []).filter((row) => row.avatar_path !== null).length === 1,
  JSON.stringify(iconRows),
);
const postAsIcon = await as('a', 'SELECT public.set_member_avatar($1, $2)', [groupId, postIds[0]]);
check('a post photo cannot become an icon', /INVALID_INPUT/.test(postAsIcon.error ?? ''), JSON.stringify(postAsIcon));
const outsiderIcon = await as('c', 'SELECT public.set_member_avatar($1, $2)', [groupId, avatarId]);
check('outsider cannot set an icon', /NOT_FOUND/.test(outsiderIcon.error ?? ''), JSON.stringify(outsiderIcon));
const directIcon = await as('a', `UPDATE public.group_members SET avatar_path = NULL WHERE group_id = $1`, [groupId]);
check('direct icon update is refused', Boolean(directIcon.error), 'update succeeded');
const badShape = await db
  .query(`UPDATE public.group_members SET avatar_path = 'https://example.invalid/a.jpg' WHERE group_id = $1`, [groupId])
  .then(() => 'accepted', (error) => error.message);
check('the column only accepts a bucket path', badShape !== 'accepted', badShape);

// The app reads these rows and results through its own validators. Feeding
// it what Postgres really returns catches a column or shape mismatch between
// the migrations and src/group/groupApiMapping.ts.
const mapping = await import(pathToFileURL(resolve(root, 'src/group/groupApiMapping.ts')).href);
const rowsAs = async (name, table, where, params) =>
  ((await as(name, `SELECT to_jsonb(t) AS j FROM public.${table} AS t WHERE ${where}`, params)).rows ?? []).map(
    (row) => row.j,
  );
const allMap = (label, rows, mapper, expected) =>
  check(
    `app reads ${label} (${rows.length} rows)`,
    rows.length >= expected && rows.every((row) => mapper(row) !== undefined),
    JSON.stringify(rows.find((row) => mapper(row) === undefined) ?? `only ${rows.length} rows`),
  );
allMap('group_details', await rowsAs('a', 'group_details', 'group_id = $1', [groupId]), mapping.mapGroupSummary, 1);
allMap('group_members', await rowsAs('a', 'group_members', 'group_id = $1', [groupId]), mapping.mapGroupMember, 2);
allMap('posts', await rowsAs('a', 'posts', 'group_id = $1', [groupId]), mapping.mapGroupPost, 3);
const memberRows = await rowsAs('a', 'group_members', 'group_id = $1', [groupId]);
check(
  'app reads the icon path',
  memberRows.map(mapping.mapGroupMember).filter((member) => member?.avatarPath === avatarPath).length === 1,
  JSON.stringify(memberRows),
);
allMap('zines', await rowsAs('a', 'zines', 'group_id = $1', [groupId]), mapping.mapGroupZine, 1);
allMap('zine_pages', await rowsAs('a', 'zine_pages', 'zine_id = $1', [zineId]), mapping.mapGroupZinePage, 2);
allMap('zine_approvals', await rowsAs('a', 'zine_approvals', 'zine_id = $1', [zineId]), mapping.mapGroupApproval, 2);
const again = await as('a', 'SELECT to_jsonb(public.create_post($1, $2)) AS j', [postIds[0], groupId]);
check('app reads the create_post result', mapping.mapGroupPost(again.rows?.[0]?.j) !== undefined, JSON.stringify(again));
check('app reads lock results', [lockA, lockB, lockDone].every((r) => mapping.mapPageLockResult(r.rows?.[0]?.r) !== undefined), JSON.stringify(lockB));
check('app reads save results', [saveA, saveB, saveStale].every((r) => mapping.mapSavePageResult(r.rows?.[0]?.r) !== undefined), JSON.stringify(saveB));
check('app reads approve results', [ap1, ap2, staleApprove].every((r) => mapping.mapApproveZineResult(r.rows?.[0]?.r) !== undefined), JSON.stringify(ap1));

console.log(failures === 0 ? '\nALL OK' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
