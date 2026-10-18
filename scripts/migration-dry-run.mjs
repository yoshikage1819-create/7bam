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

// The look of a Page: an optional third part of the decoration.
const styles = await import(pathToFileURL(resolve(root, 'src/group/zineStyles.ts')).href);
const schema = await import(pathToFileURL(resolve(root, 'src/stickers/stickerSchema.ts')).href);
const design = styles.buildPageDesign('mono', { author: 'A', caption: 'ひとこと', count: 2, date: '2026-10-13', index: 1, title: 'テスト' });
const withDesign = { ...JSON.parse(empty), design };
let designRevision = lateSave.rows?.[0]?.r?.revision;
const saveDesign = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, designRevision, JSON.stringify(withDesign)]);
check('a Page with a design saves', saveDesign.rows?.[0]?.r?.saved === true, JSON.stringify(saveDesign));
designRevision = saveDesign.rows?.[0]?.r?.revision ?? designRevision;
const storedDesign = await as('a', 'SELECT decoration FROM public.zine_pages WHERE id = $1', [pageId]);
check(
  'the stored design passes the client validator',
  schema.validatePageDecorationSnapshot(storedDesign.rows?.[0]?.decoration) &&
    storedDesign.rows?.[0]?.decoration?.design?.style === 'mono',
  JSON.stringify(storedDesign.rows?.[0]?.decoration),
);
const badDesign = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, designRevision, JSON.stringify({ ...withDesign, design: { ...design, paper: 'blue' } })]);
check('a design with an unknown paper is refused', /INVALID_INPUT/.test(badDesign.error ?? ''), JSON.stringify(badDesign));
const notObject = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, designRevision, JSON.stringify({ ...withDesign, design: [] })]);
check('a design that is not an object is refused', /INVALID_INPUT/.test(notObject.error ?? ''), JSON.stringify(notObject));
const extraKey = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, designRevision, JSON.stringify({ ...JSON.parse(empty), other: {} })]);
check('another third part is still refused', /INVALID_INPUT/.test(extraKey.error ?? ''), JSON.stringify(extraKey));
const manyTexts = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, designRevision, JSON.stringify({ ...withDesign, design: { ...design, texts: Array.from({ length: 13 }, () => design.texts[0]) } })]);
check('too many lines of type are refused', /LIMIT_REACHED/.test(manyTexts.error ?? ''), JSON.stringify(manyTexts));
const clearDesign = await as('a', 'SELECT public.save_page($1, $2, $3::jsonb) AS r', [pageId, designRevision, empty]);
check('the design can be taken away again', clearDesign.rows?.[0]?.r?.saved === true, JSON.stringify(clearDesign));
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

const mappingEarly = await import(pathToFileURL(resolve(root, 'src/group/groupApiMapping.ts')).href);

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

// Post removal: author only, hidden from everyone at once, never a post a ZINE uses.
const spareId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
await as('b', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${groupId}/${spareId}`]);
const sparePost = await as('b', 'SELECT (public.create_post($1, $2)).kind AS kind', [spareId, groupId]);
check('spare post created', !sparePost.error, JSON.stringify(sparePost));
const notAuthor = await as('a', 'SELECT public.remove_post($1)', [spareId]);
check('only the author can remove a post', /NOT_FOUND/.test(notAuthor.error ?? ''), JSON.stringify(notAuthor));
const outsiderRemove = await as('c', 'SELECT public.remove_post($1)', [spareId]);
check('outsider cannot remove a post', /NOT_FOUND/.test(outsiderRemove.error ?? ''), JSON.stringify(outsiderRemove));
const usedInZine = await as('a', 'SELECT public.remove_post($1)', [postIds[0]]);
check('a post used by a ZINE cannot be removed', /INVALID_INPUT/.test(usedInZine.error ?? ''), JSON.stringify(usedInZine));
const removed = await as('b', 'SELECT public.remove_post($1)', [spareId]);
check('author removes their post', !removed.error, JSON.stringify(removed));
const removedAgain = await as('b', 'SELECT public.remove_post($1)', [spareId]);
check('removing twice is quiet', !removedAgain.error, JSON.stringify(removedAgain));
const stillSeen = await as('a', 'SELECT count(*)::int FROM public.posts WHERE id = $1', [spareId]);
check('a removed post is hidden from every member', one(stillSeen) === 0, JSON.stringify(stillSeen));
const stillStored = (await db.query(`SELECT count(*)::int AS n FROM public.posts WHERE id = $1 AND removed_at IS NOT NULL`, [spareId])).rows[0].n;
check('the removed row is kept, not deleted', stillStored === 1, String(stillStored));
const zineFromRemoved = await as('a', 'SELECT public.create_zine($1, $2, $3, $4)', [(await db.query('SELECT gen_random_uuid() AS id')).rows[0].id, groupId, 'x', [spareId]]);
check('a removed post cannot become a Page', /NOT_FOUND/.test(zineFromRemoved.error ?? ''), JSON.stringify(zineFromRemoved));
const directRemove = await as('b', `UPDATE public.posts SET removed_at = NULL WHERE id = $1`, [spareId]);
check('direct change of removal is refused', Boolean(directRemove.error), 'update succeeded');

// ZINE rename: editing ZINEs only; raises the revision and withdraws approvals.
const renameZineId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
await as('a', 'SELECT public.create_zine($1, $2, $3, $4)', [renameZineId, groupId, 'なまえ', [postIds[1]]]);
await as('a', 'SELECT public.approve_zine($1, 1)', [renameZineId]);
const sameTitle = await as('b', 'SELECT public.rename_zine($1, $2) AS r', [renameZineId, 'なまえ']);
check('same title changes nothing', sameTitle.rows?.[0]?.r === 1, JSON.stringify(sameTitle));
const renamedZine = await as('b', 'SELECT public.rename_zine($1, $2) AS r', [renameZineId, '  あたらしい  名前 ']);
check('any member renames an editing ZINE', renamedZine.rows?.[0]?.r === 2, JSON.stringify(renamedZine));
const afterRename = await as('a', 'SELECT title, (SELECT count(*)::int FROM public.zine_approvals WHERE zine_id = $1) AS approvals FROM public.zines WHERE id = $1', [renameZineId]);
check('rename normalises the title and withdraws approvals', afterRename.rows?.[0]?.title === 'あたらしい 名前' && afterRename.rows?.[0]?.approvals === 0, JSON.stringify(afterRename));
const emptyTitle = await as('a', 'SELECT public.rename_zine($1, $2)', [renameZineId, '   ']);
check('empty title is refused', /INVALID_INPUT/.test(emptyTitle.error ?? ''), JSON.stringify(emptyTitle));
const renameCompleted = await as('a', 'SELECT public.rename_zine($1, $2)', [zineId, 'だめ']);
check('a completed ZINE cannot be renamed', /INVALID_INPUT/.test(renameCompleted.error ?? ''), JSON.stringify(renameCompleted));
const outsiderRename = await as('c', 'SELECT public.rename_zine($1, $2)', [renameZineId, 'x']);
check('outsider cannot rename', /NOT_FOUND/.test(outsiderRename.error ?? ''), JSON.stringify(outsiderRename));

// Theme slots, captions, and the Group clock.
const clockResult = await as('a', 'SELECT public.group_clock($1) AS r', [groupId]);
const slotNow = clockResult.rows?.[0]?.r?.slot;
check('group_clock names the date and the slot', [1, 2, 3].includes(slotNow) && /^\d{4}-\d{2}-\d{2}$/.test(clockResult.rows?.[0]?.r?.local_date ?? ''), JSON.stringify(clockResult));
const outsiderClock = await as('c', 'SELECT public.group_clock($1)', [groupId]);
check('outsider cannot read the clock', /NOT_FOUND/.test(outsiderClock.error ?? ''), JSON.stringify(outsiderClock));
const slotRows = await as('a', `SELECT kind, theme_slot FROM public.posts WHERE group_id = $1 AND removed_at IS NULL`, [groupId]);
check(
  'Theme posts carry the slot and Other posts do not',
  (slotRows.rows ?? []).every((row) => (row.kind === 'theme') === (row.theme_slot !== null)) &&
    (slotRows.rows ?? []).filter((row) => row.kind === 'theme').every((row) => row.theme_slot === slotNow),
  JSON.stringify(slotRows),
);
const captionId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
await as('b', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${groupId}/${captionId}`]);
const tooLong = await as('b', 'SELECT public.create_post($1, $2, $3)', [captionId, groupId, 'あ'.repeat(81)]);
check('a caption over 80 characters is refused', /INVALID_INPUT/.test(tooLong.error ?? ''), JSON.stringify(tooLong));
const withCaption = await as('b', 'SELECT to_jsonb(public.create_post($1, $2, $3)) AS j', [captionId, groupId, '  ひとこと  そえる ']);
check('a caption is trimmed and stored', withCaption.rows?.[0]?.j?.caption === 'ひとこと そえる', JSON.stringify(withCaption));
check('the app reads the caption', mappingEarly.mapGroupPost(withCaption.rows?.[0]?.j)?.caption === 'ひとこと そえる', JSON.stringify(withCaption));
check('the app reads the clock', mappingEarly.mapGroupClock(clockResult.rows?.[0]?.r) !== undefined, JSON.stringify(clockResult));

// Notifications: written by triggers, read only by their recipient.
const listA = await as('a', 'SELECT public.list_notifications() AS r');
const listB = await as('b', 'SELECT public.list_notifications() AS r');
const listC = await as('c', 'SELECT public.list_notifications() AS r');
const kindsA = (listA.rows?.[0]?.r ?? []).map((item) => item.kind);
check('A is told about B joining, B posting, and the completed ZINE', ['member_joined', 'post', 'zine_completed'].every((kind) => kindsA.includes(kind)), JSON.stringify(kindsA));
check('nobody is notified about their own action', !(listB.rows?.[0]?.r ?? []).some((item) => item.kind === 'member_joined'), JSON.stringify(listB.rows?.[0]?.r));
check('an outsider has no notifications', (listC.rows?.[0]?.r ?? []).length === 0, JSON.stringify(listC));
check('a removed post is not announced', !(listA.rows?.[0]?.r ?? []).some((item) => item.post_id === spareId), 'removed post listed');
check('the app reads every notification', (listA.rows?.[0]?.r ?? []).every((item) => mappingEarly.mapGroupNotification(item) !== undefined), JSON.stringify((listA.rows?.[0]?.r ?? []).find((item) => mappingEarly.mapGroupNotification(item) === undefined)));
const directRead = await as('a', 'SELECT count(*) FROM public.notifications');
check('the notifications table cannot be read directly', Boolean(directRead.error), 'select succeeded');
await as('a', 'SELECT public.mark_notifications_read()');
const afterRead = await as('a', 'SELECT public.list_notifications() AS r');
check('marking read affects only the caller', (afterRead.rows?.[0]?.r ?? []).every((item) => item.read === true) && (await as('b', 'SELECT public.list_notifications() AS r')).rows[0].r.some((item) => item.read === false), JSON.stringify(afterRead));

// Push: a Member saves a subscription; only the service role can claim a delivery, once.
const endpoint = 'https://push.example.invalid/send/abc123';
const p256dh = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';
const authKey = 'k8JV6sjdbhAi1n3_LDBLvA';
const badSub = await as('a', 'SELECT public.save_push_subscription($1, $2, $3)', ['http://insecure.example', p256dh, authKey]);
check('a subscription must be an https endpoint', /INVALID_INPUT/.test(badSub.error ?? ''), JSON.stringify(badSub));
const savedSub = await as('a', 'SELECT public.save_push_subscription($1, $2, $3)', [endpoint, p256dh, authKey]);
check('a Member saves a push subscription', !savedSub.error, JSON.stringify(savedSub));
const savedAgain = await as('a', 'SELECT public.save_push_subscription($1, $2, $3)', [endpoint, p256dh, authKey]);
check('saving it again is quiet', !savedAgain.error, JSON.stringify(savedAgain));
const memberClaim = await as('a', 'SELECT public.claim_push_delivery($1)', [avatarId]);
check('a Member cannot claim a delivery', Boolean(memberClaim.error), 'call succeeded');
const directSubs = await as('a', 'SELECT count(*) FROM private.push_subscriptions');
check('subscriptions cannot be read directly', Boolean(directSubs.error), 'select succeeded');
const pushId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
await as('b', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${groupId}/${pushId}`]);
await as('b', 'SELECT public.create_post($1, $2)', [pushId, groupId]);
const noteForA = (await db.query(`SELECT id FROM public.notifications WHERE post_id = $1`, [pushId])).rows[0]?.id;
check('the post made a notification for the other Member', Boolean(noteForA), 'no notification row');
await db.exec('RESET ROLE; SET ROLE service_role;');
const claim1 = await db.query('SELECT public.claim_push_delivery($1) AS r', [noteForA]).then((r) => r.rows[0].r, (e) => ({ error: e.message }));
const claim2 = await db.query('SELECT public.claim_push_delivery($1) AS r', [noteForA]).then((r) => r.rows[0].r, (e) => ({ error: e.message }));
await db.exec('RESET ROLE');
check(
  'the service role claims a delivery with the text and that Member\'s subscription',
  claim1?.subscriptions?.length === 1 && claim1.subscriptions[0].endpoint === endpoint && /写真を投稿しました$/.test(claim1.body ?? '') && claim1.title === '放課後クラブ',
  JSON.stringify(claim1),
);
check('a delivery is handed out only once', claim2 === null, JSON.stringify(claim2));
const removedSub = await as('a', 'SELECT public.delete_push_subscription($1)', [endpoint]);
check('a Member removes their subscription', !removedSub.error && (await db.query('SELECT count(*)::int AS n FROM private.push_subscriptions')).rows[0].n === 0, JSON.stringify(removedSub));

// Group icon: any active Member, an uploaded object of the Group, never a post photo.
const iconId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
await as('b', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${groupId}/${iconId}`]);
const setGroupIcon = await as('b', 'SELECT public.set_group_icon($1, $2) AS r', [groupId, iconId]);
check('any Member sets the Group icon', setGroupIcon.rows?.[0]?.r === `${groupId}/${iconId}`, JSON.stringify(setGroupIcon));
const iconSeen = await as('a', 'SELECT icon_path FROM public.group_details WHERE group_id = $1', [groupId]);
check('the other Member sees the Group icon', iconSeen.rows?.[0]?.icon_path === `${groupId}/${iconId}`, JSON.stringify(iconSeen));
const outsiderGroupIcon = await as('c', 'SELECT public.set_group_icon($1, $2)', [groupId, iconId]);
check('outsider cannot set the Group icon', /NOT_FOUND/.test(outsiderGroupIcon.error ?? ''), JSON.stringify(outsiderGroupIcon));
const postAsGroupIcon = await as('a', 'SELECT public.set_group_icon($1, $2)', [groupId, postIds[0]]);
check('a post photo cannot become the Group icon', /INVALID_INPUT/.test(postAsGroupIcon.error ?? ''), JSON.stringify(postAsGroupIcon));

// Adding photos to a ZINE that is still being edited.
const growId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
await as('a', 'SELECT public.create_zine($1, $2, $3, $4)', [growId, groupId, 'ふやす', [postIds[0]]]);
await as('a', 'SELECT public.approve_zine($1, 1)', [growId]);
const added = await as('b', 'SELECT public.add_zine_pages($1, $2) AS r', [growId, [postIds[1], postIds[2]]]);
check('a Member adds photos to an editing ZINE', added.rows?.[0]?.r === 2, JSON.stringify(added));
const grown = await as('a', 'SELECT array_agg(post_id ORDER BY position) AS posts, (SELECT count(*)::int FROM public.zine_approvals WHERE zine_id = $1) AS approvals FROM public.zine_pages WHERE zine_id = $1', [growId]);
check('new Pages are appended in order and approvals are withdrawn', JSON.stringify(grown.rows?.[0]?.posts) === JSON.stringify([postIds[0], postIds[1], postIds[2]]) && grown.rows?.[0]?.approvals === 0, JSON.stringify(grown));
const addTwice = await as('a', 'SELECT public.add_zine_pages($1, $2)', [growId, [postIds[1]]]);
check('a photo cannot be added twice', /INVALID_INPUT/.test(addTwice.error ?? ''), JSON.stringify(addTwice));
const addToDone = await as('a', 'SELECT public.add_zine_pages($1, $2)', [zineId, [pushId]]);
check('a completed ZINE takes no more photos', /INVALID_INPUT/.test(addToDone.error ?? ''), JSON.stringify(addToDone));
const addRemoved = await as('a', 'SELECT public.add_zine_pages($1, $2)', [growId, [spareId]]);
check('a removed post cannot be added', /NOT_FOUND/.test(addRemoved.error ?? ''), JSON.stringify(addRemoved));
const outsiderAdd = await as('c', 'SELECT public.add_zine_pages($1, $2)', [growId, [pushId]]);
check('outsider cannot add photos', /NOT_FOUND/.test(outsiderAdd.error ?? ''), JSON.stringify(outsiderAdd));

// Reactions: one per Member per post, a fixed set, the author is told once.
const heart = String.fromCodePoint(0x2764, 0xfe0f);
const fire = String.fromCodePoint(0x1f525);
const clap = String.fromCodePoint(0x1f44f);
const joy = String.fromCodePoint(0x1f602);
const react1 = await as('b', 'SELECT public.set_post_reaction($1, $2)', [postIds[0], heart]);
check('a Member reacts to a post', !react1.error, JSON.stringify(react1));
const react2 = await as('b', 'SELECT public.set_post_reaction($1, $2)', [postIds[0], fire]);
const reactRows = await as('a', 'SELECT member_id, emoji FROM public.post_reactions WHERE post_id = $1', [postIds[0]]);
check('changing the emoji keeps one reaction per Member', !react2.error && (reactRows.rows ?? []).length === 1 && reactRows.rows[0].emoji === fire, JSON.stringify(reactRows));
const badEmoji = await as('b', 'SELECT public.set_post_reaction($1, $2)', [postIds[0], 'x']);
check('only the fixed set is accepted', /INVALID_INPUT/.test(badEmoji.error ?? ''), JSON.stringify(badEmoji));
const outsiderReact = await as('c', 'SELECT public.set_post_reaction($1, $2)', [postIds[0], heart]);
check('outsider cannot react', /NOT_FOUND/.test(outsiderReact.error ?? ''), JSON.stringify(outsiderReact));
const outsiderSeesReactions = await as('c', 'SELECT count(*)::int FROM public.post_reactions');
check('outsider sees no reactions', one(outsiderSeesReactions) === 0, JSON.stringify(outsiderSeesReactions));
const directReact = await as('a', `INSERT INTO public.post_reactions (post_id, member_id, group_id, emoji) VALUES ($1, gen_random_uuid(), $2, $3)`, [postIds[0], groupId, heart]);
check('direct reaction write is refused', Boolean(directReact.error), 'insert succeeded');
await as('b', 'SELECT public.set_post_reaction($1, NULL)', [postIds[0]]);
await as('b', 'SELECT public.set_post_reaction($1, $2)', [postIds[0], clap]);
await as('a', 'SELECT public.set_post_reaction($1, $2)', [postIds[0], joy]);
const reactionNotes = (await db.query(`SELECT count(*)::int AS n FROM public.notifications WHERE kind = 'reaction' AND post_id = $1`, [postIds[0]])).rows[0].n;
check('the author is told once per Member, and never about their own reaction', reactionNotes === 1, String(reactionNotes));
const reactionListed = await as('a', 'SELECT public.list_notifications() AS r');
check('the app reads the reaction notification', (reactionListed.rows?.[0]?.r ?? []).some((item) => item.kind === 'reaction' && mappingEarly.mapGroupNotification(item) !== undefined), JSON.stringify((reactionListed.rows?.[0]?.r ?? []).filter((item) => item.kind === 'reaction')));

// One profile per person, shown in every Group.
const profileA = await as('a', 'SELECT public.get_profile() AS r');
check('the first membership created the profile', profileA.rows?.[0]?.r?.display_name === 'あ', JSON.stringify(profileA));
const secondGroup = await as('a', `SELECT public.create_group('ふたつめ', 'べつの名前', 'Asia/Tokyo') AS r`);
const secondGroupId = secondGroup.rows?.[0]?.r;
const nameInSecond = await as('a', 'SELECT display_name FROM public.group_members WHERE group_id = $1', [secondGroupId]);
check('a new Group shows the profile name, not a new one', nameInSecond.rows?.[0]?.display_name === 'あ', JSON.stringify(nameInSecond));
const renamed2 = await as('a', 'SELECT public.set_profile_name($1) AS r', ['  あたらしい  なまえ ']);
const userIdA = (await as('a', 'SELECT member_id FROM public.group_members WHERE group_id = $1 LIMIT 1', [secondGroupId])).rows[0].member_id;
const namesAfter = await as('a', 'SELECT DISTINCT display_name FROM public.group_members WHERE member_id = $1', [userIdA]);
check('a new name appears in every Group', renamed2.rows?.[0]?.r === 'あたらしい なまえ' && (namesAfter.rows ?? []).length === 1 && namesAfter.rows[0].display_name === 'あたらしい なまえ', JSON.stringify(namesAfter));
const nameSeenByB = await as('b', 'SELECT count(*)::int FROM public.group_members WHERE group_id = $1 AND display_name = $2', [groupId, 'あたらしい なまえ']);
check('the other Member sees the new name', one(nameSeenByB) === 1, JSON.stringify(nameSeenByB));
const emptyName = await as('a', 'SELECT public.set_profile_name($1)', ['   ']);
check('an empty name is refused', /INVALID_INPUT/.test(emptyName.error ?? ''), JSON.stringify(emptyName));
const profilePhotoId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
const ownFolder = await as('a', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${userIdA}/${profilePhotoId}`]);
check('a person uploads into their own folder', !ownFolder.error, JSON.stringify(ownFolder));
const strayId = (await db.query('SELECT gen_random_uuid() AS id')).rows[0].id;
const othersFolder = await as('b', `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('group-photos', $1, auth.uid())`, [`${userIdA}/${strayId}`]);
check('nobody uploads into the folder of another person', Boolean(othersFolder.error), 'insert succeeded');
const setProfileIcon = await as('a', 'SELECT public.set_profile_avatar($1) AS r', [profilePhotoId]);
const iconEverywhere = await as('a', 'SELECT count(*)::int FROM public.group_members WHERE member_id = $1 AND avatar_path = $2', [userIdA, `${userIdA}/${profilePhotoId}`]);
check('the profile icon appears in every Group', setProfileIcon.rows?.[0]?.r === `${userIdA}/${profilePhotoId}` && one(iconEverywhere) === 2, JSON.stringify(iconEverywhere));
const bReadsIcon = await as('b', 'SELECT count(*)::int FROM storage.objects WHERE name = $1', [`${userIdA}/${profilePhotoId}`]);
check('someone who shares a Group can read the icon photo', one(bReadsIcon) === 1, JSON.stringify(bReadsIcon));
const cReadsIcon = await as('c', 'SELECT count(*)::int FROM storage.objects WHERE name = $1', [`${userIdA}/${profilePhotoId}`]);
check('someone who shares no Group cannot', one(cReadsIcon) === 0, JSON.stringify(cReadsIcon));
const directProfile = await as('a', 'SELECT count(*) FROM public.profiles');
check('profiles cannot be read directly', Boolean(directProfile.error), 'select succeeded');
const noProfileYet = await as('c', 'SELECT public.get_profile() AS r');
check('someone in no Group has no profile yet', noProfileYet.rows?.[0]?.r === null, JSON.stringify(noProfileYet));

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
  memberRows.map(mapping.mapGroupMember).filter((member) => member?.avatarPath !== undefined).length === 1,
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

// Leaving: only a Member who left nothing behind, and it is not undone by an invite.
users.d = (await db.query('INSERT INTO auth.users DEFAULT VALUES RETURNING id')).rows[0].id;
await as('d', 'SELECT public.bootstrap_user()');
const membersBefore = one(await as('a', 'SELECT count(*)::int FROM public.group_members WHERE group_id = $1', [groupId]));
const helperToken = one(await as('a', 'SELECT public.create_invite($1)', [groupId]));
const helperJoin = await as('d', 'SELECT public.claim_invite($1, $2)', [helperToken, 'で']);
check('a helper joins', !helperJoin.error && one(helperJoin) === groupId, helperJoin.error);

// Layers on a post: each Member saves only their own; everyone in the Group reads all.
const { createPageDoodleLayer } = await import(pathToFileURL(resolve(root, 'src/doodle/strokeSchema.ts')).href);
const layerOf = (strokes, stickers = []) =>
  JSON.stringify({
    bundledStickerPlacements: stickers,
    doodleLayer: {
      // Built by the app, so the rows read back below are ones it accepts.
      ...createPageDoodleLayer([]),
      strokes: Array.from({ length: strokes }, (_, index) => ({
        createdOrder: index,
        points: [{ order: 0, x: 0.1, y: 0.1 }, { order: 1, x: 0.2, y: 0.3 }],
        strokeId: `local-doodle-stroke-dry-${index}`,
      })),
    },
  });
const saveLayer = (name, postId, expected, decoration) =>
  as(name, 'SELECT public.save_post_layer($1, $2, $3::jsonb) AS r', [postId, expected, decoration]);
const layerFirst = await saveLayer('b', postIds[0], 0, layerOf(1));
check('a Member saves a layer on a post', layerFirst.rows?.[0]?.r?.saved === true && layerFirst.rows[0].r.revision === 1, JSON.stringify(layerFirst));
const layerStale = await saveLayer('b', postIds[0], 0, layerOf(2));
check('a stale save is refused and returns the stored layer', layerStale.rows?.[0]?.r?.saved === false && layerStale.rows[0].r.revision === 1 && layerStale.rows[0].r.decoration?.doodleLayer?.strokes?.length === 1, JSON.stringify(layerStale));
const layerRetry = await saveLayer('b', postIds[0], 0, layerOf(1));
check('a retry of a save that went through counts as saved', layerRetry.rows?.[0]?.r?.saved === true && layerRetry.rows[0].r.revision === 1, JSON.stringify(layerRetry));
const layerSecond = await saveLayer('b', postIds[0], 1, layerOf(2));
check('the next save raises the revision', layerSecond.rows?.[0]?.r?.revision === 2, JSON.stringify(layerSecond));
const layerByA = await saveLayer('a', postIds[0], 0, layerOf(3));
const bLayerAfterA = await as('a', `SELECT jsonb_array_length(decoration -> 'doodleLayer' -> 'strokes')::int AS n FROM public.post_layers WHERE post_id = $1 ORDER BY 1`, [postIds[0]]);
check('another Member saving makes their own layer and leaves the first as it was', layerByA.rows?.[0]?.r?.saved === true && (bLayerAfterA.rows ?? []).map((row) => row.n).join(',') === '2,3', JSON.stringify(bLayerAfterA));
const outsiderLayer = await saveLayer('c', postIds[0], 0, layerOf(1));
check('an outsider cannot save a layer', /NOT_FOUND/.test(outsiderLayer.error ?? ''), JSON.stringify(outsiderLayer));
const outsiderReadsLayers = await as('c', 'SELECT count(*)::int FROM public.post_layers');
check('an outsider reads no layers', one(outsiderReadsLayers) === 0, JSON.stringify(outsiderReadsLayers));
const memberReadsLayers = await as('b', 'SELECT count(*)::int FROM public.post_layers WHERE post_id = $1', [postIds[0]]);
check('a Member reads every layer of the post', one(memberReadsLayers) === 2, JSON.stringify(memberReadsLayers));
const directLayerWrite = await as('b', 'UPDATE public.post_layers SET revision = 9');
const directLayerWritten = (await db.query('SELECT count(*)::int AS n FROM public.post_layers WHERE revision = 9')).rows[0].n;
check('layers cannot be written directly', Boolean(directLayerWrite.error) || directLayerWritten === 0, JSON.stringify(directLayerWrite));
const designLayer = await saveLayer('b', postIds[0], 2, JSON.stringify({ ...JSON.parse(layerOf(1)), design: {} }));
check('a layer with a design is refused', /INVALID_INPUT/.test(designLayer.error ?? ''), JSON.stringify(designLayer));
const crowdedLayer = await saveLayer('b', postIds[0], 2, layerOf(601));
check('a layer with too many lines is refused', /LIMIT_REACHED/.test(crowdedLayer.error ?? ''), JSON.stringify(crowdedLayer).slice(0, 200));
const layerMapping = await import(pathToFileURL(resolve(root, 'src/group/groupApiMapping.ts')).href);
const layerRows = ((await as('a', 'SELECT to_jsonb(t) AS j FROM public.post_layers AS t WHERE post_id = $1', [postIds[0]])).rows ?? []).map((row) => row.j);
check('app reads post_layers', layerRows.length === 2 && layerRows.every((row) => layerMapping.mapPostLayer(row) !== undefined), JSON.stringify(layerRows.find((row) => layerMapping.mapPostLayer(row) === undefined) ?? layerRows.length));
check('app reads save_post_layer results', [layerFirst, layerStale, layerRetry, layerSecond].every((r) => layerMapping.mapSavePostLayerResult(r.rows?.[0]?.r) !== undefined), JSON.stringify(layerStale));
// A helper with something on a layer has left content behind; emptied, they can go.
await saveLayer('d', postIds[0], 0, layerOf(1));
const helperWithLayer = await as('d', 'SELECT public.leave_group($1)', [groupId]);
check('a Member with a layer cannot leave', /HAS_CONTENT/.test(helperWithLayer.error ?? ''), JSON.stringify(helperWithLayer));
const emptied = await saveLayer('d', postIds[0], 1, layerOf(0));
check('a layer can be emptied', emptied.rows?.[0]?.r?.saved === true, JSON.stringify(emptied));

const authorLeaves = await as('b', 'SELECT public.leave_group($1)', [groupId]);
check('a Member with posts cannot leave', /HAS_CONTENT/.test(authorLeaves.error ?? ''), JSON.stringify(authorLeaves));
const outsiderLeaves = await as('c', 'SELECT public.leave_group($1)', [groupId]);
check('an outsider leaving reports NOT_FOUND', /NOT_FOUND/.test(outsiderLeaves.error ?? ''), JSON.stringify(outsiderLeaves));
const helperLeaves = await as('d', 'SELECT public.leave_group($1)', [groupId]);
check('the helper leaves', !helperLeaves.error, helperLeaves.error);
const membersAfter = one(await as('a', 'SELECT count(*)::int FROM public.group_members WHERE group_id = $1', [groupId]));
check('the Member list is as before', membersAfter === membersBefore, `${membersBefore} -> ${membersAfter}`);
const helperSees = one(await as('d', 'SELECT count(*)::int FROM public.group_details'));
check('the one who left sees no Group', helperSees === 0, String(helperSees));
const kept = (await db.query('SELECT is_active FROM private.current_memberships WHERE user_id = (SELECT id FROM private.domain_users WHERE auth_user_id = $1) AND group_id = $2', [users.d, groupId])).rows;
check('the Membership is kept as nonactive', kept.length === 1 && kept[0].is_active === false, JSON.stringify(kept));
const leaveTwice = await as('d', 'SELECT public.leave_group($1)', [groupId]);
check('leaving twice reports NOT_FOUND', /NOT_FOUND/.test(leaveTwice.error ?? ''), JSON.stringify(leaveTwice));
const secondToken = one(await as('a', 'SELECT public.create_invite($1)', [groupId]));
const rejoin = await as('d', 'SELECT public.claim_invite($1, $2)', [secondToken, 'で']);
check('an invite does not bring back one who left', /NOT_FOUND/.test(rejoin.error ?? ''), JSON.stringify(rejoin));

// Theme change notifications: once per person and slot, only near the change.
const themes = await import(pathToFileURL(resolve(root, 'src/group/groupThemes.ts')).href);
const titleMismatch = [];
for (let day = 0; day < 42; day += 1) {
  const date = new Date(Date.UTC(2026, 9, 1 + day)).toISOString().slice(0, 10);
  for (const slot of [1, 2, 3]) {
    const sqlTitle = (await db.query('SELECT private.theme_title($1::date, $2::smallint) AS t', [date, slot])).rows[0].t;
    if (sqlTitle !== themes.themeForSlot(date, slot).title) titleMismatch.push(`${date}/${slot}: ${sqlTitle}`);
  }
}
check('the Server names the same Theme as the app', titleMismatch.length === 0, titleMismatch.slice(0, 3).join(', '));
const groupsOfA = one(await as('a', 'SELECT count(*)::int FROM public.group_details'));
const themeRowsOf = async (name) => (await db.query(
  `SELECT n.group_id, n.theme_date::text AS d, n.theme_slot AS s, n.id FROM public.notifications AS n
   INNER JOIN private.domain_users AS u ON u.id = n.recipient_id
   WHERE n.kind = 'theme' AND u.auth_user_id = $1 ORDER BY n.created_at`, [users[name]])).rows;
const announce = async (at) => (await db.query('SELECT private.announce_theme_slots($1::timestamptz) AS n', [at])).rows[0].n;
const beforeChange = await announce('2026-10-19T01:50:00Z');
const aBefore = await themeRowsOf('a');
check('nothing is announced long after a change', aBefore.length === 0, `${beforeChange} ${JSON.stringify(aBefore)}`);
await announce('2026-10-19T02:01:00Z');
const aRows = await themeRowsOf('a');
check('a Member in two Groups is told once, in the Group joined first', aRows.length === 1 && aRows[0].d === '2026-10-19' && aRows[0].s === 2 && aRows[0].group_id === groupId && groupsOfA >= 2, `${groupsOfA} ${JSON.stringify(aRows)}`);
check('the other Member is told too', (await themeRowsOf('b')).length === 1);
check('one who left is not told', (await themeRowsOf('d')).length === 0);
check('an outsider is not told', (await themeRowsOf('c')).filter((row) => row.group_id === groupId).length === 0);
const announcedAgain = await announce('2026-10-19T02:20:00Z');
check('running again tells nobody twice', (await themeRowsOf('a')).length === 1 && (await themeRowsOf('b')).length === 1, String(announcedAgain));
await announce('2026-10-19T08:00:00Z');
check('the evening Theme is told as well', (await themeRowsOf('a')).map((row) => row.s).join(',') === '2,3', JSON.stringify(await themeRowsOf('a')));
const themeList = await as('a', 'SELECT public.list_notifications() AS l');
const themeItems = (themeList.rows?.[0]?.l ?? []).filter((item) => item.kind === 'theme');
const notificationMapping = await import(pathToFileURL(resolve(root, 'src/group/groupApiMapping.ts')).href);
const mappedThemes = themeItems.map((item) => notificationMapping.mapGroupNotification(item));
check('app reads Theme notifications', mappedThemes.length === 2 && mappedThemes.every((item) => item?.kind === 'theme' && item.themeDate === '2026-10-19' && item.themeSlot !== undefined), JSON.stringify(themeItems));
const themePush = (await db.query('SELECT public.claim_push_delivery($1) AS r', [aRows[0].id])).rows[0].r;
check('the push names the slot and the Theme', themePush?.title === '7bam' && themePush?.body === `昼のテーマ「${themes.themeForSlot('2026-10-19', 2).title}」がはじまりました`, JSON.stringify(themePush));
const looseTheme = await as('a', `INSERT INTO public.notifications (recipient_id, group_id, kind) SELECT id, $1, 'theme' FROM private.domain_users LIMIT 1`, [groupId]);
check('Members cannot write notifications', Boolean(looseTheme.error), JSON.stringify(looseTheme));
let themeWithoutDate = '';
try {
  await db.query(`INSERT INTO public.notifications (recipient_id, group_id, kind) SELECT recipient_id, group_id, 'theme' FROM public.notifications LIMIT 1`);
} catch (error) {
  themeWithoutDate = error.message;
}
check('a Theme notification needs its date and slot', /notifications_theme_fields/.test(themeWithoutDate), themeWithoutDate);

console.log(failures === 0 ? '\nALL OK' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
