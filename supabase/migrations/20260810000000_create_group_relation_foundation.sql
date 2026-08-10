create schema if not exists private;

create table private.domain_users (
  id uuid not null default gen_random_uuid(),
  auth_user_id uuid,
  constraint domain_users_pkey primary key (id),
  constraint domain_users_auth_user_id_key unique (auth_user_id),
  constraint domain_users_auth_user_id_fkey foreign key (auth_user_id)
    references auth.users (id)
    on delete set null
);

create table private.groups (
  id uuid not null default gen_random_uuid(),
  constraint groups_pkey primary key (id)
);

create table private.current_memberships (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  group_id uuid not null,
  is_active boolean not null default false,
  constraint current_memberships_pkey primary key (id),
  constraint current_memberships_user_id_fkey foreign key (user_id)
    references private.domain_users (id)
    on delete restrict,
  constraint current_memberships_group_id_fkey foreign key (group_id)
    references private.groups (id)
    on delete restrict,
  constraint current_memberships_user_id_group_id_key unique (user_id, group_id)
);

create index current_memberships_group_id_idx
  on private.current_memberships (group_id);
