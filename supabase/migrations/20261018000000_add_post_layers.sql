-- Doodles and Stickers on a post, left at the time of a reaction.
--
-- Each Member has at most one layer per post and changes only their own.
-- Everyone's layers are shown stacked over the photo; the photo itself is
-- never changed. Nobody, the author of the post included, can change or
-- remove another Member's layer. A viewer can hide all layers on their own
-- screen; that is not stored.

BEGIN;

CREATE TABLE public.post_layers (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  decoration jsonb NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, member_id)
);

CREATE INDEX post_layers_group_idx ON public.post_layers (group_id);

ALTER TABLE public.post_layers ENABLE ROW LEVEL SECURITY;
CREATE POLICY post_layers_read_for_active_members ON public.post_layers
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));
REVOKE ALL PRIVILEGES ON TABLE public.post_layers FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.post_layers TO authenticated;

-- Saves the caller's own layer on a post. p_expected_revision is the revision
-- the caller last saw (0 when they have no layer yet). A layer emptied of
-- everything is kept as an empty layer, so revisions never go back.
-- Returns {saved, revision, decoration}: on a revision mismatch nothing is
-- written and the stored layer comes back, except when it already equals
-- what is being saved (a retry of a save whose answer was lost).
CREATE FUNCTION public.save_post_layer(
  p_post_id uuid, p_expected_revision integer, p_decoration jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_post public.posts%ROWTYPE;
  v_layer public.post_layers%ROWTYPE;
  v_current integer;
BEGIN
  SELECT * INTO v_post FROM public.posts WHERE id = p_post_id;
  IF v_user IS NULL OR NOT FOUND OR v_post.removed_at IS NOT NULL
    OR NOT private.is_active_group_member(v_post.group_id)
  THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  -- The same two parts as a Page, without a design; the parts inside are
  -- checked by the app that draws them.
  IF p_expected_revision IS NULL OR p_expected_revision < 0
    OR p_decoration IS NULL
    OR pg_catalog.jsonb_typeof(p_decoration) <> 'object'
    OR pg_catalog.octet_length(p_decoration::text) > 300000
    OR NOT (p_decoration ?& ARRAY['bundledStickerPlacements', 'doodleLayer'])
    OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(p_decoration)) <> 2
    OR pg_catalog.jsonb_typeof(p_decoration -> 'bundledStickerPlacements') <> 'array'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'doodleLayer') <> 'object'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'doodleLayer' -> 'strokes') IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF pg_catalog.jsonb_array_length(p_decoration -> 'bundledStickerPlacements') > 60
    OR pg_catalog.jsonb_array_length(p_decoration -> 'doodleLayer' -> 'strokes') > 600
  THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  SELECT * INTO v_layer FROM public.post_layers
  WHERE post_id = p_post_id AND member_id = v_user
  FOR UPDATE;
  v_current := CASE WHEN FOUND THEN v_layer.revision ELSE 0 END;

  IF v_current <> p_expected_revision THEN
    IF v_current > 0 AND v_layer.decoration = p_decoration THEN
      RETURN pg_catalog.jsonb_build_object(
        'saved', true, 'revision', v_current, 'decoration', v_layer.decoration);
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'saved', false, 'revision', v_current,
      'decoration', CASE WHEN v_current > 0 THEN v_layer.decoration ELSE NULL END);
  END IF;

  IF v_current = 0 THEN
    INSERT INTO public.post_layers (post_id, member_id, group_id, decoration, revision)
    VALUES (p_post_id, v_user, v_post.group_id, p_decoration, 1);
  ELSE
    UPDATE public.post_layers
    SET decoration = p_decoration, revision = v_current + 1, updated_at = pg_catalog.now()
    WHERE post_id = p_post_id AND member_id = v_user;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'saved', true, 'revision', v_current + 1, 'decoration', p_decoration);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.save_post_layer(uuid, integer, jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.save_post_layer(uuid, integer, jsonb) TO authenticated;

-- Same as before, and a Member whose layer still has something on it has
-- left content behind too.
CREATE OR REPLACE FUNCTION public.leave_group(p_group_id uuid)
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
    OR EXISTS (
      SELECT 1 FROM public.post_layers
      WHERE group_id = p_group_id AND member_id = v_user
        AND (pg_catalog.jsonb_array_length(decoration -> 'bundledStickerPlacements') > 0
          OR pg_catalog.jsonb_array_length(decoration -> 'doodleLayer' -> 'strokes') > 0)
    )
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

COMMIT;
