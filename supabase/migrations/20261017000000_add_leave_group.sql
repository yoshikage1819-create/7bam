-- A Member who has left nothing behind can leave a Group.
--
-- What happens to the posts, photos and ZINEs of a Member who leaves is not
-- decided (RSK-016), so this refuses anyone who posted or started a ZINE in
-- the Group. It is for a helper who joined only to edit Pages. The Membership
-- is kept as nonactive, never deleted, and claim_invite does not reactivate it.

BEGIN;

CREATE FUNCTION public.leave_group(p_group_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
BEGIN
  IF v_user IS NULL OR p_group_id IS NULL OR NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF EXISTS (SELECT 1 FROM public.posts WHERE group_id = p_group_id AND author_id = v_user)
    OR EXISTS (SELECT 1 FROM public.zines WHERE group_id = p_group_id AND created_by = v_user)
    OR EXISTS (SELECT 1 FROM public.post_reactions WHERE group_id = p_group_id AND member_id = v_user)
  THEN
    RAISE EXCEPTION 'HAS_CONTENT';
  END IF;

  UPDATE public.zine_pages
  SET lock_holder = NULL, lock_expires_at = NULL
  WHERE group_id = p_group_id AND lock_holder = v_user;
  -- Approvals of a ZINE still being edited go; a completed ZINE keeps its record.
  DELETE FROM public.zine_approvals AS approval
  USING public.zines AS zine
  WHERE approval.zine_id = zine.id
    AND approval.group_id = p_group_id
    AND approval.member_id = v_user
    AND zine.status = 'editing';

  UPDATE private.current_memberships
  SET is_active = false
  WHERE user_id = v_user AND group_id = p_group_id;
  DELETE FROM public.group_members
  WHERE group_id = p_group_id AND member_id = v_user;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.leave_group(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.leave_group(uuid) TO authenticated;

COMMIT;
