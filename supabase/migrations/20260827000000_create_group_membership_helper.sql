BEGIN;

CREATE FUNCTION private.is_active_group_member(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH matching_domain_users AS (
    SELECT domain_user.id
    FROM private.domain_users AS domain_user
    WHERE domain_user.auth_user_id = auth.uid()
  ),
  matching_current_memberships AS (
    SELECT current_membership.is_active
    FROM matching_domain_users AS domain_user
    INNER JOIN private.current_memberships AS current_membership
      ON current_membership.user_id = domain_user.id
    INNER JOIN private.groups AS target_group
      ON target_group.id = current_membership.group_id
    WHERE current_membership.group_id = target_group_id
  )
  SELECT
    (SELECT pg_catalog.count(*) FROM matching_domain_users) = 1
    AND (
      SELECT
        pg_catalog.count(*) = 1
        AND pg_catalog.bool_and(membership.is_active) IS TRUE
      FROM matching_current_memberships AS membership
    );
$function$;

REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION private.is_active_group_member(uuid) FROM service_role;

COMMIT;
