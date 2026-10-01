BEGIN;

SELECT plan(33);

-- TST-004: the exposed Group Post relation remains the approved three-column read slice.
SELECT has_table(
  'public',
  'posts',
  'the public Group Post relation exists'
);
SELECT columns_are(
  'public',
  'posts',
  ARRAY['id', 'group_id', 'group_local_date'],
  'the public Group Post relation has only the approved columns'
);
SELECT col_type_is('public', 'posts', 'id', 'uuid', 'the Post id is uuid');
SELECT col_not_null('public', 'posts', 'id', 'the Post id is not null');
SELECT col_is_pk('public', 'posts', 'id', 'the Post id is the primary key');
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attrdef AS attribute_default
    INNER JOIN pg_catalog.pg_attribute AS attribute
      ON attribute.attrelid = attribute_default.adrelid
      AND attribute.attnum = attribute_default.adnum
    WHERE attribute_default.adrelid = 'public.posts'::pg_catalog.regclass
      AND attribute.attname = 'id'
  ),
  'the Post id has no default'
);
SELECT col_type_is(
  'public',
  'posts',
  'group_id',
  'uuid',
  'the Group ownership reference is uuid'
);
SELECT col_not_null(
  'public',
  'posts',
  'group_id',
  'the Group ownership reference is not null'
);
SELECT fk_ok(
  'public',
  'posts',
  'group_id',
  'private',
  'groups',
  'id',
  'the Group Post references the private Group identity'
);
SELECT is(
  (
    SELECT foreign_key.confdeltype
    FROM pg_catalog.pg_constraint AS foreign_key
    WHERE foreign_key.conrelid = 'public.posts'::pg_catalog.regclass
      AND foreign_key.confrelid = 'private.groups'::pg_catalog.regclass
      AND foreign_key.contype = 'f'
  ),
  'r'::"char",
  'deleting a referenced private Group is restricted'
);
SELECT col_type_is(
  'public',
  'posts',
  'group_local_date',
  'date',
  'the Group local date is date'
);
SELECT col_not_null(
  'public',
  'posts',
  'group_local_date',
  'the Group local date is not null'
);
SELECT ok(
  (
    SELECT relation.relrowsecurity
    FROM pg_catalog.pg_class AS relation
    WHERE relation.oid = 'public.posts'::pg_catalog.regclass
  ),
  'row level security is enabled'
);
SELECT ok(
  NOT (
    SELECT relation.relforcerowsecurity
    FROM pg_catalog.pg_class AS relation
    WHERE relation.oid = 'public.posts'::pg_catalog.regclass
  ),
  'row level security is not forced'
);
SELECT is(
  (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'posts'
      AND policy.cmd = 'SELECT'
  ),
  1::bigint,
  'there is exactly one SELECT policy'
);
SELECT is(
  (
    SELECT policy.roles
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'posts'
      AND policy.cmd = 'SELECT'
  ),
  ARRAY['authenticated']::name[],
  'the SELECT policy applies only to authenticated'
);
SELECT is(
  (
    SELECT pg_catalog.regexp_replace(policy.qual, '[[:space:]]+', '', 'g')
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'posts'
      AND policy.cmd = 'SELECT'
  ),
  'private.is_active_group_member(group_id)',
  'the SELECT policy uses only the membership helper on group_id'
);
SELECT is(
  (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'posts'
      AND policy.cmd IN ('INSERT', 'UPDATE', 'DELETE')
  ),
  0::bigint,
  'there are no INSERT, UPDATE, or DELETE policies'
);

SELECT ok(
  pg_catalog.has_table_privilege('authenticated', 'public.posts', 'SELECT')
  AND NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.posts',
    'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
  ),
  'authenticated has SELECT and no other table privilege'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class AS relation
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(relation.relacl, pg_catalog.acldefault('r', relation.relowner))
    ) AS privilege
    WHERE relation.oid = 'public.posts'::pg_catalog.regclass
      AND privilege.grantee = 0
  ),
  'PUBLIC has no table privilege'
);
SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'anon',
    'public.posts',
    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
  ),
  'anon has no Post privilege'
);
SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'service_role',
    'public.posts',
    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
  ),
  'service_role has no Post privilege'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class AS relation
    INNER JOIN pg_catalog.pg_namespace AS relation_schema
      ON relation_schema.oid = relation.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(relation.relacl, pg_catalog.acldefault('r', relation.relowner))
    ) AS privilege
    INNER JOIN pg_catalog.pg_roles AS grantee
      ON grantee.oid = privilege.grantee
    WHERE relation_schema.nspname = 'private'
      AND relation.relname IN ('domain_users', 'groups', 'current_memberships')
      AND grantee.rolname = 'authenticated'
  ),
  'authenticated has no direct privilege on the private relations'
);
SELECT ok(
  NOT pg_catalog.has_schema_privilege('authenticated', 'private', 'USAGE'),
  'authenticated has no USAGE privilege on the private schema'
);

INSERT INTO auth.users (id)
VALUES
  ('44100000-0000-4000-8000-000000000001'),
  ('44100000-0000-4000-8000-000000000002'),
  ('44100000-0000-4000-8000-000000000003'),
  ('44100000-0000-4000-8000-000000000004'),
  ('44100000-0000-4000-8000-000000000005');

INSERT INTO private.domain_users (id, auth_user_id)
VALUES
  ('44100000-0000-4000-8000-000000000011', '44100000-0000-4000-8000-000000000001'),
  ('44100000-0000-4000-8000-000000000012', '44100000-0000-4000-8000-000000000002'),
  ('44100000-0000-4000-8000-000000000013', '44100000-0000-4000-8000-000000000003'),
  ('44100000-0000-4000-8000-000000000014', '44100000-0000-4000-8000-000000000004');

INSERT INTO private.groups (id)
VALUES
  ('44100000-0000-4000-8000-000000000021'),
  ('44100000-0000-4000-8000-000000000022');

INSERT INTO public.posts (id, group_id, group_local_date)
VALUES
  (
    '44100000-0000-4000-8000-000000000031',
    '44100000-0000-4000-8000-000000000021',
    DATE '2026-09-07'
  ),
  (
    '44100000-0000-4000-8000-000000000032',
    '44100000-0000-4000-8000-000000000022',
    DATE '2026-09-07'
  );

INSERT INTO private.current_memberships (id, user_id, group_id, is_active)
VALUES
  (
    '44100000-0000-4000-8000-000000000041',
    '44100000-0000-4000-8000-000000000011',
    '44100000-0000-4000-8000-000000000021',
    true
  ),
  (
    '44100000-0000-4000-8000-000000000042',
    '44100000-0000-4000-8000-000000000013',
    '44100000-0000-4000-8000-000000000021',
    false
  ),
  (
    '44100000-0000-4000-8000-000000000043',
    '44100000-0000-4000-8000-000000000014',
    '44100000-0000-4000-8000-000000000022',
    true
  );

-- TST-061: safe synthetic rows exercise the approved Group Post RLS matrix without corruption.
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44100000-0000-4000-8000-000000000001',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  ARRAY(SELECT id FROM public.posts ORDER BY id),
  ARRAY['44100000-0000-4000-8000-000000000031']::uuid[],
  'an exact-one active Member reads only Posts for the target Group'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44100000-0000-4000-8000-000000000002',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT pg_catalog.count(*) FROM public.posts),
  0::bigint,
  'a mapped nonmember reads no Group Post'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44100000-0000-4000-8000-000000000003',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT pg_catalog.count(*) FROM public.posts),
  0::bigint,
  'an inactive Member reads no Group Post'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44100000-0000-4000-8000-000000000004',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  ARRAY(SELECT id FROM public.posts ORDER BY id),
  ARRAY['44100000-0000-4000-8000-000000000032']::uuid[],
  'a Member of another Group cannot read the first Group Post'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44100000-0000-4000-8000-000000000005',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT pg_catalog.count(*) FROM public.posts),
  0::bigint,
  'an unmapped identity reads no Group Post'
);
RESET ROLE;

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT id FROM public.posts$$,
  '42501',
  'permission denied for table posts',
  'anon cannot read the Group Post relation'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44100000-0000-4000-8000-000000000001',
  true
);
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$INSERT INTO public.posts (id, group_id, group_local_date)
    VALUES (
      '44100000-0000-4000-8000-000000000033',
      '44100000-0000-4000-8000-000000000021',
      DATE '2026-09-07'
    )$$,
  '42501',
  'permission denied for table posts',
  'authenticated cannot insert a Group Post'
);
SELECT throws_ok(
  $$UPDATE public.posts SET group_local_date = group_local_date
    WHERE id = '44100000-0000-4000-8000-000000000031'$$,
  '42501',
  'permission denied for table posts',
  'authenticated cannot update a Group Post'
);
SELECT throws_ok(
  $$DELETE FROM public.posts
    WHERE id = '44100000-0000-4000-8000-000000000031'$$,
  '42501',
  'permission denied for table posts',
  'authenticated cannot delete a Group Post'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
