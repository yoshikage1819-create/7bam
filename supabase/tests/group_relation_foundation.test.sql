begin;

-- Existing traceability only: TST-003, TST-004, TST-046, TST-061.
-- This structural suite does not satisfy the actual RLS or recovery gates.
select plan(54);

select has_schema('private', 'private schema exists');
select has_table('private', 'domain_users', 'domain_users relation exists');
select has_table('private', 'groups', 'groups relation exists');
select has_table(
  'private',
  'current_memberships',
  'current_memberships relation exists'
);

select columns_are(
  'private',
  'domain_users',
  array['id', 'auth_user_id'],
  'domain_users has only the approved columns'
);
select columns_are(
  'private',
  'groups',
  array['id'],
  'groups has only the approved columns'
);
select columns_are(
  'private',
  'current_memberships',
  array['id', 'user_id', 'group_id', 'is_active'],
  'current_memberships has only the approved columns'
);

select col_type_is('private', 'domain_users', 'id', 'uuid', 'domain user id is uuid');
select col_type_is(
  'private',
  'domain_users',
  'auth_user_id',
  'uuid',
  'Auth mapping is uuid'
);
select col_type_is('private', 'groups', 'id', 'uuid', 'group id is uuid');
select col_type_is(
  'private',
  'current_memberships',
  'id',
  'uuid',
  'current Membership id is uuid'
);
select col_type_is(
  'private',
  'current_memberships',
  'user_id',
  'uuid',
  'Membership User reference is uuid'
);
select col_type_is(
  'private',
  'current_memberships',
  'group_id',
  'uuid',
  'Membership Group reference is uuid'
);
select col_type_is(
  'private',
  'current_memberships',
  'is_active',
  'boolean',
  'active marker is boolean'
);

select col_not_null('private', 'domain_users', 'id', 'domain user id is required');
select col_is_null(
  'private',
  'domain_users',
  'auth_user_id',
  'Auth mapping is nullable'
);
select col_not_null('private', 'groups', 'id', 'group id is required');
select col_not_null(
  'private',
  'current_memberships',
  'id',
  'current Membership id is required'
);
select col_not_null(
  'private',
  'current_memberships',
  'user_id',
  'Membership User reference is required'
);
select col_not_null(
  'private',
  'current_memberships',
  'group_id',
  'Membership Group reference is required'
);
select col_not_null(
  'private',
  'current_memberships',
  'is_active',
  'active marker is required'
);

select col_default_is(
  'private',
  'domain_users',
  'id',
  'gen_random_uuid()',
  'domain user id is Database generated'
);
select col_default_is(
  'private',
  'groups',
  'id',
  'gen_random_uuid()',
  'group id is Database generated'
);
select col_default_is(
  'private',
  'current_memberships',
  'id',
  'gen_random_uuid()',
  'current Membership id is Database generated'
);
select col_default_is(
  'private',
  'current_memberships',
  'is_active',
  'false',
  'active marker defaults fail-closed'
);

select col_is_pk('private', 'domain_users', 'id', 'domain user id is the primary key');
select col_is_pk('private', 'groups', 'id', 'group id is the primary key');
select col_is_pk(
  'private',
  'current_memberships',
  'id',
  'current Membership id is the primary key'
);

select col_is_unique(
  'private',
  'domain_users',
  'auth_user_id',
  'Auth mapping is unique when present'
);
select cols_are_unique(
  'private',
  'current_memberships',
  array['user_id', 'group_id'],
  'User and Group pair is unique'
);
select is(
  (
    select c.conkey = array[user_column.attnum, group_column.attnum]::smallint[]
    from pg_constraint as c
    join pg_class as relation on relation.oid = c.conrelid
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    join pg_attribute as user_column
      on user_column.attrelid = relation.oid
      and user_column.attname = 'user_id'
    join pg_attribute as group_column
      on group_column.attrelid = relation.oid
      and group_column.attname = 'group_id'
    where namespace.nspname = 'private'
      and relation.relname = 'current_memberships'
      and c.conname = 'current_memberships_user_id_group_id_key'
      and c.contype = 'u'
  ),
  true,
  'pair unique order is User then Group'
);
select is(
  (
    select count(*)
    from pg_constraint as c
    join pg_class as relation on relation.oid = c.conrelid
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    join pg_attribute as user_column
      on user_column.attrelid = relation.oid
      and user_column.attname = 'user_id'
    where namespace.nspname = 'private'
      and relation.relname = 'current_memberships'
      and c.contype = 'u'
      and c.conkey = array[user_column.attnum]::smallint[]
  ),
  0::bigint,
  'User alone is not unique'
);
select is(
  (
    select count(*)
    from pg_constraint as c
    join pg_class as relation on relation.oid = c.conrelid
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    join pg_attribute as active_column
      on active_column.attrelid = relation.oid
      and active_column.attname = 'is_active'
    where namespace.nspname = 'private'
      and relation.relname = 'current_memberships'
      and c.contype = 'u'
      and active_column.attnum = any(c.conkey)
  ),
  0::bigint,
  'active marker is not part of a unique key'
);

select fk_ok(
  'private',
  'domain_users',
  'auth_user_id',
  'auth',
  'users',
  'id',
  'Auth mapping references the Auth primary identity'
);
select fk_ok(
  'private',
  'current_memberships',
  'user_id',
  'private',
  'domain_users',
  'id',
  'Membership references its domain User'
);
select fk_ok(
  'private',
  'current_memberships',
  'group_id',
  'private',
  'groups',
  'id',
  'Membership references its Group'
);
select is(
  (
    select confdeltype
    from pg_constraint
    where conname = 'domain_users_auth_user_id_fkey'
      and connamespace = 'private'::regnamespace
  ),
  'n'::"char",
  'Auth deletion sets the mapping to null'
);
select is(
  (
    select confdeltype
    from pg_constraint
    where conname = 'current_memberships_user_id_fkey'
      and connamespace = 'private'::regnamespace
  ),
  'r'::"char",
  'domain User deletion is restricted'
);
select is(
  (
    select confdeltype
    from pg_constraint
    where conname = 'current_memberships_group_id_fkey'
      and connamespace = 'private'::regnamespace
  ),
  'r'::"char",
  'Group deletion is restricted'
);

select is(
  (
    select count(*)
    from pg_index as index_definition
    join pg_class as relation on relation.oid = index_definition.indrelid
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    join pg_attribute as group_column
      on group_column.attrelid = relation.oid
      and group_column.attname = 'group_id'
    where namespace.nspname = 'private'
      and relation.relname = 'current_memberships'
      and not index_definition.indisunique
      and index_definition.indnkeyatts = 1
      and index_definition.indkey[0] = group_column.attnum
  ),
  1::bigint,
  'there is exactly one non-unique Group lookup index'
);
select is(
  (
    select index_definition.indexrelid::regclass::text
    from pg_index as index_definition
    join pg_class as relation on relation.oid = index_definition.indrelid
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    join pg_attribute as group_column
      on group_column.attrelid = relation.oid
      and group_column.attname = 'group_id'
    where namespace.nspname = 'private'
      and relation.relname = 'current_memberships'
      and not index_definition.indisunique
      and index_definition.indnkeyatts = 1
      and index_definition.indkey[0] = group_column.attnum
  ),
  'private.current_memberships_group_id_idx',
  'Group lookup index has the approved identity'
);

with inserted as (
  insert into private.domain_users default values
  returning id
)
select ok(
  id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
  'Database generates a UUID v4 domain User identity'
)
from inserted;

with inserted as (
  insert into private.groups default values
  returning id
)
select ok(
  id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
  'Database generates a UUID v4 Group identity'
)
from inserted;

insert into auth.users (id)
values ('10000000-0000-4000-8000-000000000001');

insert into private.domain_users (id, auth_user_id)
values (
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001'
);

insert into private.groups (id)
values
  ('30000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002');

with inserted as (
  insert into private.current_memberships (user_id, group_id)
  values (
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001'
  )
  returning id, is_active
)
select ok(
  id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
  'Database generates a UUID v4 current Membership identity'
)
from inserted;

select is(
  (
    select is_active
    from private.current_memberships
    where user_id = '20000000-0000-4000-8000-000000000001'
      and group_id = '30000000-0000-4000-8000-000000000001'
  ),
  false,
  'omitted active marker defaults to false'
);

select lives_ok(
  $$
    insert into private.current_memberships (user_id, group_id, is_active)
    values (
      '20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      true
    )
  $$,
  'one User can belong to multiple Groups'
);

select throws_ok(
  $$
    insert into private.current_memberships (user_id, group_id, is_active)
    values (
      '20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      true
    )
  $$,
  '23505',
  'duplicate key value violates unique constraint "current_memberships_user_id_group_id_key"',
  'a second current Membership for the same pair is rejected'
);

select lives_ok(
  $$
    insert into private.domain_users (id, auth_user_id)
    values ('20000000-0000-4000-8000-000000000002', null)
  $$,
  'multiple domain Users may have a null Auth mapping'
);

select throws_ok(
  $$
    insert into private.domain_users (id, auth_user_id)
    values (
      '20000000-0000-4000-8000-000000000003',
      '10000000-0000-4000-8000-000000000001'
    )
  $$,
  '23505',
  'duplicate key value violates unique constraint "domain_users_auth_user_id_key"',
  'a present Auth mapping cannot be duplicated'
);

select lives_ok(
  $$
    delete from auth.users
    where id = '10000000-0000-4000-8000-000000000001'
  $$,
  'synthetic Auth identity deletion succeeds'
);
select is(
  (
    select auth_user_id
    from private.domain_users
    where id = '20000000-0000-4000-8000-000000000001'
  ),
  null::uuid,
  'Auth deletion detaches the nullable mapping'
);
select is(
  (
    select count(*)
    from private.domain_users
    where id = '20000000-0000-4000-8000-000000000001'
  ),
  1::bigint,
  'Auth deletion does not cascade-delete the domain User'
);
select is(
  (
    select count(*)
    from private.groups
    where id in (
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002'
    )
  ),
  2::bigint,
  'Auth deletion does not cascade-delete Groups'
);
select is(
  (
    select count(*)
    from private.current_memberships
    where user_id = '20000000-0000-4000-8000-000000000001'
  ),
  2::bigint,
  'Auth deletion does not cascade-delete current Memberships'
);

select * from finish();
rollback;
