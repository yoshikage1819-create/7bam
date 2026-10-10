-- Member icon (2026-10-11, Product Owner request): a Member may show one of
-- their own uploaded photos as their icon inside a Group.
-- The photo lives in the same private bucket and path shape as posts
-- (<group_id>/<uuid>), so the existing Storage policies already limit it to
-- active Members of that Group. Nothing here makes a photo visible outside
-- the Group, and no object is ever deleted: a new icon is a new object.
BEGIN;

ALTER TABLE public.group_members
  ADD COLUMN avatar_path text
  CHECK (
    avatar_path IS NULL
    OR avatar_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  );

-- Call after uploading the photo to <group_id>/<avatar_id>. NULL clears the
-- icon. A Member can only change their own row, and only to an object that
-- exists in this Group's folder and is not the photo of a post (a post stays
-- a post; it is not silently reused as somebody's icon).
CREATE FUNCTION public.set_member_avatar(p_group_id uuid, p_avatar_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_path text;
BEGIN
  IF v_user IS NULL OR p_group_id IS NULL OR NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF p_avatar_id IS NOT NULL THEN
    v_path := p_group_id::text || '/' || p_avatar_id::text;
    IF NOT EXISTS (
      SELECT 1 FROM storage.objects WHERE bucket_id = 'group-photos' AND name = v_path
    ) THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
    IF EXISTS (SELECT 1 FROM public.posts WHERE object_path = v_path) THEN
      RAISE EXCEPTION 'INVALID_INPUT';
    END IF;
  END IF;

  UPDATE public.group_members
  SET avatar_path = v_path
  WHERE group_id = p_group_id AND member_id = v_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  RETURN v_path;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.set_member_avatar(uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.set_member_avatar(uuid, uuid) TO authenticated;

COMMIT;
