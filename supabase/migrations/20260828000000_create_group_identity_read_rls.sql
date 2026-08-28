BEGIN;

CREATE TABLE public.groups (
  id uuid PRIMARY KEY REFERENCES private.groups(id) ON DELETE RESTRICT
);

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY group_identity_read_for_active_members
ON public.groups
FOR SELECT
TO authenticated
USING (private.is_active_group_member(id));

REVOKE ALL PRIVILEGES ON TABLE public.groups FROM PUBLIC;
REVOKE ALL PRIVILEGES ON TABLE public.groups FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.groups FROM authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.groups FROM service_role;
GRANT SELECT ON TABLE public.groups TO authenticated;

REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM service_role;
GRANT EXECUTE ON FUNCTION private.is_active_group_member(uuid) TO authenticated;

COMMIT;
