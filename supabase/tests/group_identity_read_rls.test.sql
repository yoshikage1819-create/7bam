BEGIN;

SELECT plan(31);

-- TST-004: the exposed Group identity relation and policy stay id-only and read-only.
SELECT has_table(
  'public',
  'groups',
  'the public Group identity relation exists'
);
SELECT columns_are(
  'public',
  'groups',
  ARRAY['id'],
  'the public Group identity relation has only the id column'
);
SELECT col_type_is(
  'public',
  'groups',
  'id',
  'uuid',
  'the public Group identity is uuid'
);
SELECT col_not_null(
  'public',
  'groups',
  'id',
  'the public Group identity is not null'
);
SELECT col_is_pk(
  'public',
  'groups',
  'id',
  'the public Group identity is the primary key'
);
SELECT fk_ok(
  'public',
  'groups',
  'id',
  'private',
  'groups',
  'id',
  'the public Group identity references the private Group identity'
);
SELECT is(
  (
    SELECT foreign_key.confdeltype
    FROM pg_catalog.pg_constraint AS foreign_key
    WHERE foreign_key.conrelid = 'public.groups'::pg_catalog.regclass
      AND foreign_key.confrelid = 'private.groups'::pg_catalog.regclass
      AND foreign_key.contype = 'f'
  ),
  'r'::"char",
  'deleting a referenced private Group is restricted'
);
SELECT ok(
  (
    SELECT relation.relrowsecurity
    FROM pg_catalog.pg_class AS relation
    WHERE relation.oid = 'public.groups'::pg_catalog.regclass
  ),
  'row level security is enabled'
);
SELECT ok(
  NOT (
    SELECT relation.relforcerowsecurity
    FROM pg_catalog.pg_class AS relation
    WHERE relation.oid = 'public.groups'::pg_catalog.regclass
  ),
  'row level security is not forced'
);
SELECT is(
  (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'groups'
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
      AND policy.tablename = 'groups'
      AND policy.cmd = 'SELECT'
  ),
  ARRAY['authenticated']::name[],
  'the SELECT policy applies only to authenticated'
);
SELECT is(
  (
    SELECT pg_catalog.regexp_replace(
      policy.qual,
      '[[:space:]]+',
      '',
      'g'
    )
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'groups'
      AND policy.cmd = 'SELECT'
  ),
  'private.is_active_group_member(id)',
  'the SELECT policy uses only the membership helper on id'
);
SELECT is(
  (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'groups'
      AND policy.cmd IN ('INSERT', 'UPDATE', 'DELETE')
  ),
  0::bigint,
  'there are no INSERT, UPDATE, or DELETE policies'
);

SELECT ok(
  pg_catalog.has_table_privilege('authenticated', 'public.groups', 'SELECT')
  AND NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.groups',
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
    WHERE relation.oid = 'public.groups'::pg_catalog.regclass
      AND privilege.grantee = 0
  ),
  'PUBLIC has no table privilege'
);
SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'anon',
    'public.groups',
    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
  ),
  'anon has no table privilege'
);
SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'service_role',
    'public.groups',
    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
  ),
  'service_role has no table privilege'
);
SELECT ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'private.is_active_group_member(uuid)',
    'EXECUTE'
  ),
  'authenticated has helper EXECUTE privilege'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS helper
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(helper.proacl, pg_catalog.acldefault('f', helper.proowner))
    ) AS privilege
    WHERE helper.oid = pg_catalog.to_regprocedure(
      'private.is_active_group_member(uuid)'
    )
      AND privilege.grantee = 0
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'PUBLIC has no helper EXECUTE privilege'
);
SELECT ok(
  NOT pg_catalog.has_function_privilege(
    'anon',
    'private.is_active_group_member(uuid)',
    'EXECUTE'
  ),
  'anon has no helper EXECUTE privilege'
);
SELECT ok(
  NOT pg_catalog.has_function_privilege(
    'service_role',
    'private.is_active_group_member(uuid)',
    'EXECUTE'
  ),
  'service_role has no helper EXECUTE privilege'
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
      AND relation.relname IN (
        'domain_users',
        'groups',
        'current_memberships'
      )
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
  ('43100000-0000-4000-8000-000000000001'),
  ('43100000-0000-4000-8000-000000000002'),
  ('43100000-0000-4000-8000-000000000003');

INSERT INTO private.domain_users (id, auth_user_id)
VALUES
  (
    '43100000-0000-4000-8000-000000000011',
    '43100000-0000-4000-8000-000000000001'
  ),
  (
    '43100000-0000-4000-8000-000000000012',
    '43100000-0000-4000-8000-000000000002'
  ),
  (
    '43100000-0000-4000-8000-000000000013',
    '43100000-0000-4000-8000-000000000003'
  );

INSERT INTO private.groups (id)
VALUES
  ('43100000-0000-4000-8000-000000000021'),
  ('43100000-0000-4000-8000-000000000022'),
  ('43100000-0000-4000-8000-000000000023'),
  ('43100000-0000-4000-8000-000000000024');

INSERT INTO public.groups (id)
VALUES
  ('43100000-0000-4000-8000-000000000021'),
  ('43100000-0000-4000-8000-000000000022'),
  ('43100000-0000-4000-8000-000000000023'),
  ('43100000-0000-4000-8000-000000000024');

INSERT INTO private.current_memberships (id, user_id, group_id, is_active)
VALUES
  (
    '43100000-0000-4000-8000-000000000031',
    '43100000-0000-4000-8000-000000000011',
    '43100000-0000-4000-8000-000000000021',
    true
  ),
  (
    '43100000-0000-4000-8000-000000000032',
    '43100000-0000-4000-8000-000000000011',
    '43100000-0000-4000-8000-000000000022',
    false
  ),
  (
    '43100000-0000-4000-8000-000000000033',
    '43100000-0000-4000-8000-000000000012',
    '43100000-0000-4000-8000-000000000023',
    true
  );

-- TST-061: safe synthetic rows exercise the minimum RLS candidates without corruption.
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '43100000-0000-4000-8000-000000000001',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  ARRAY(SELECT id FROM public.groups ORDER BY id),
  ARRAY['43100000-0000-4000-8000-000000000021']::uuid[],
  'an exact-one active Member reads only the target Group identity'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '43100000-0000-4000-8000-000000000003',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT pg_catalog.count(*) FROM public.groups),
  0::bigint,
  'a mapped nonmember reads no Group identity'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '43100000-0000-4000-8000-000000000099',
  true
);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT pg_catalog.count(*) FROM public.groups),
  0::bigint,
  'an unmapped identity reads no Group identity'
);
RESET ROLE;

SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT pg_catalog.count(*) FROM public.groups),
  0::bigint,
  'an unauthenticated identity reads no Group identity'
);
RESET ROLE;

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT id FROM public.groups$$,
  '42501',
  'permission denied for table groups',
  'anon cannot read the Group identity relation'
);
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '43100000-0000-4000-8000-000000000001',
  true
);
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$INSERT INTO public.groups (id)
    VALUES ('43100000-0000-4000-8000-000000000024')$$,
  '42501',
  'permission denied for table groups',
  'authenticated cannot insert a Group identity'
);
SELECT throws_ok(
  $$UPDATE public.groups SET id = id
    WHERE id = '43100000-0000-4000-8000-000000000021'$$,
  '42501',
  'permission denied for table groups',
  'authenticated cannot update a Group identity'
);
SELECT throws_ok(
  $$DELETE FROM public.groups
    WHERE id = '43100000-0000-4000-8000-000000000021'$$,
  '42501',
  'permission denied for table groups',
  'authenticated cannot delete a Group identity'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
