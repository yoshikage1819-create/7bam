BEGIN;

CREATE TABLE public.posts (
  id uuid NOT NULL,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  group_local_date date NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY group_post_read_for_active_members
ON public.posts
FOR SELECT
TO authenticated
USING (private.is_active_group_member(group_id));

REVOKE ALL PRIVILEGES ON TABLE public.posts FROM PUBLIC;
REVOKE ALL PRIVILEGES ON TABLE public.posts FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.posts FROM authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.posts FROM service_role;
GRANT SELECT ON TABLE public.posts TO authenticated;

COMMIT;
