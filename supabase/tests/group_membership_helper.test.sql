BEGIN;

SELECT plan(27);

-- TST-004: the helper contract is fixed, schema-qualified, and owner-only.
SELECT ok(
  pg_catalog.to_regprocedure('private.is_active_group_member(uuid)') IS NOT NULL,
  'the uuid helper signature exists'
);
SELECT ok(
  (SELECT result_type.oid = helper.prorettype
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   INNER JOIN pg_catalog.pg_type AS result_type
     ON result_type.oid = 'pg_catalog.bool'::pg_catalog.regtype
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper returns boolean'
);
SELECT ok(
  (SELECT helper_language.lanname = 'sql'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   INNER JOIN pg_catalog.pg_language AS helper_language
     ON helper_language.oid = helper.prolang
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper uses SQL language'
);
SELECT ok(
  (SELECT helper.provolatile = 's'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper is STABLE'
);
SELECT ok(
  (SELECT helper.prosecdef
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper is SECURITY DEFINER'
);
SELECT ok(
  NOT (SELECT helper.proleakproof
       FROM pg_catalog.pg_proc AS helper
       INNER JOIN pg_catalog.pg_namespace AS helper_schema
         ON helper_schema.oid = helper.pronamespace
       WHERE helper_schema.nspname = 'private'
         AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper is not leakproof'
);
SELECT ok(
  (SELECT helper.proconfig = ARRAY['search_path=""']::text[]
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper has an empty search_path'
);
SELECT ok(
  (SELECT pg_catalog.pg_get_function_arguments(helper.oid) = 'target_group_id uuid'
          AND pg_catalog.pg_get_functiondef(helper.oid) ~ 'auth[.]uid[(][)]'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the helper accepts only the target Group and derives identity from auth.uid()'
);
SELECT ok(
  (SELECT pg_catalog.pg_get_functiondef(helper.oid) ~ 'private[.]domain_users'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the domain User relation is schema-qualified'
);
SELECT ok(
  (SELECT pg_catalog.pg_get_functiondef(helper.oid) ~ 'private[.]groups'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the Group relation is schema-qualified'
);
SELECT ok(
  (SELECT pg_catalog.pg_get_functiondef(helper.oid) ~ 'private[.]current_memberships'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the current Membership relation is schema-qualified'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS helper
    INNER JOIN pg_catalog.pg_namespace AS helper_schema
      ON helper_schema.oid = helper.pronamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(helper.proacl, pg_catalog.acldefault('f', helper.proowner))
    ) AS privilege
    WHERE helper_schema.nspname = 'private'
      AND helper.proname = 'is_active_group_member'
      AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')
      AND privilege.grantee = 0
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'PUBLIC has no EXECUTE privilege'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS helper
    INNER JOIN pg_catalog.pg_namespace AS helper_schema
      ON helper_schema.oid = helper.pronamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(helper.proacl, pg_catalog.acldefault('f', helper.proowner))
    ) AS privilege
    INNER JOIN pg_catalog.pg_roles AS grantee ON grantee.oid = privilege.grantee
    WHERE helper_schema.nspname = 'private'
      AND helper.proname = 'is_active_group_member'
      AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')
      AND grantee.rolname = 'anon'
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'anon has no EXECUTE privilege'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS helper
    INNER JOIN pg_catalog.pg_namespace AS helper_schema
      ON helper_schema.oid = helper.pronamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(helper.proacl, pg_catalog.acldefault('f', helper.proowner))
    ) AS privilege
    INNER JOIN pg_catalog.pg_roles AS grantee ON grantee.oid = privilege.grantee
    WHERE helper_schema.nspname = 'private'
      AND helper.proname = 'is_active_group_member'
      AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')
      AND grantee.rolname = 'authenticated'
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'authenticated has no EXECUTE privilege'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS helper
    INNER JOIN pg_catalog.pg_namespace AS helper_schema
      ON helper_schema.oid = helper.pronamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(helper.proacl, pg_catalog.acldefault('f', helper.proowner))
    ) AS privilege
    INNER JOIN pg_catalog.pg_roles AS grantee ON grantee.oid = privilege.grantee
    WHERE helper_schema.nspname = 'private'
      AND helper.proname = 'is_active_group_member'
      AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')
      AND grantee.rolname = 'service_role'
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'service_role has no EXECUTE privilege'
);
SELECT ok(
  (SELECT count(*) = 3 AND pg_catalog.bool_and(relation.relowner = helper.proowner)
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   INNER JOIN pg_catalog.pg_class AS relation ON true
   INNER JOIN pg_catalog.pg_namespace AS relation_schema
     ON relation_schema.oid = relation.relnamespace
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
      AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')
     AND relation_schema.nspname = 'private'
     AND relation.relname IN ('domain_users', 'groups', 'current_memberships')),
  'the helper and all three private relations have one common owner'
);
SELECT ok(
  (SELECT owner_role.rolname <> 'anon'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   INNER JOIN pg_catalog.pg_roles AS owner_role ON owner_role.oid = helper.proowner
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the inferred helper owner is not anon'
);
SELECT ok(
  (SELECT owner_role.rolname <> 'authenticated'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   INNER JOIN pg_catalog.pg_roles AS owner_role ON owner_role.oid = helper.proowner
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the inferred helper owner is not authenticated'
);
SELECT ok(
  (SELECT owner_role.rolname <> 'service_role'
   FROM pg_catalog.pg_proc AS helper
   INNER JOIN pg_catalog.pg_namespace AS helper_schema
     ON helper_schema.oid = helper.pronamespace
   INNER JOIN pg_catalog.pg_roles AS owner_role ON owner_role.oid = helper.proowner
   WHERE helper_schema.nspname = 'private'
     AND helper.proname = 'is_active_group_member'
     AND helper.oid = pg_catalog.to_regprocedure('private.is_active_group_member(uuid)')),
  'the inferred helper owner is not service_role'
);

INSERT INTO auth.users (id)
VALUES
  ('42100000-0000-4000-8000-000000000001'),
  ('42100000-0000-4000-8000-000000000002');

INSERT INTO private.domain_users (id, auth_user_id)
VALUES
  (
    '42100000-0000-4000-8000-000000000011',
    '42100000-0000-4000-8000-000000000001'
  ),
  (
    '42100000-0000-4000-8000-000000000012',
    '42100000-0000-4000-8000-000000000002'
  );

INSERT INTO private.groups (id)
VALUES
  ('42100000-0000-4000-8000-000000000021'),
  ('42100000-0000-4000-8000-000000000022'),
  ('42100000-0000-4000-8000-000000000023'),
  ('42100000-0000-4000-8000-000000000024');

INSERT INTO private.current_memberships (id, user_id, group_id, is_active)
VALUES
  (
    '42100000-0000-4000-8000-000000000031',
    '42100000-0000-4000-8000-000000000011',
    '42100000-0000-4000-8000-000000000021',
    false
  ),
  (
    '42100000-0000-4000-8000-000000000032',
    '42100000-0000-4000-8000-000000000011',
    '42100000-0000-4000-8000-000000000022',
    true
  ),
  (
    '42100000-0000-4000-8000-000000000033',
    '42100000-0000-4000-8000-000000000012',
    '42100000-0000-4000-8000-000000000023',
    true
  );

-- TST-061: only an exact-one active current Membership returns true.
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000022') = false,
  'an unauthenticated identity returns false'
);

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '42100000-0000-4000-8000-000000000001',
  true
);
SELECT ok(
  private.is_active_group_member(NULL) = false,
  'a NULL target Group returns false'
);

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '42100000-0000-4000-8000-000000000099',
  true
);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000022') = false,
  'an unmapped identity returns false'
);

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '42100000-0000-4000-8000-000000000001',
  true
);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000099') = false,
  'a missing Group returns false'
);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000024') = false,
  'a missing current Membership returns false'
);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000021') = false,
  'an inactive current Membership returns false'
);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000023') = false,
  'a different Group does not reuse another Group Membership'
);
SELECT ok(
  private.is_active_group_member('42100000-0000-4000-8000-000000000022') = true,
  'one active current Membership for the target Group returns true'
);

SELECT * FROM finish();
ROLLBACK;
