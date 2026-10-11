-- Post removal and ZINE rename (2026-10-11, demo scope).
--
-- remove_post: the author can take back their own post. It is hidden at once
-- from every Member (DEC-012: a deleted Post is hidden immediately). Nothing
-- is physically deleted here: the row and the Storage object stay. A post
-- that any ZINE uses cannot be removed, so a ZINE never loses a Page.
--
-- rename_zine: any active Member can rename a ZINE that is still being
-- edited. The title is part of what Members approve, so a rename raises the
-- revision and withdraws earlier approvals, exactly like a Page save.
BEGIN;

ALTER TABLE public.posts ADD COLUMN removed_at timestamptz;

-- Removed posts are invisible to every API read.
DROP POLICY group_post_read_for_active_members ON public.posts;
CREATE POLICY group_post_read_for_active_members
ON public.posts
FOR SELECT
TO authenticated
USING (removed_at IS NULL AND private.is_active_group_member(group_id));

-- A removed Theme post frees the day's Theme slot for a new one.
DROP INDEX public.posts_one_theme_per_author_day;
CREATE UNIQUE INDEX posts_one_theme_per_author_day
  ON public.posts (group_id, author_id, group_local_date)
  WHERE kind = 'theme' AND removed_at IS NULL;

CREATE FUNCTION public.remove_post(p_post_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_post public.posts%ROWTYPE;
BEGIN
  SELECT * INTO v_post FROM public.posts WHERE id = p_post_id FOR UPDATE;
  -- Somebody else's post, an unknown post, and a post in a Group the caller
  -- is not in all look the same.
  IF v_user IS NULL OR NOT FOUND OR v_post.author_id <> v_user
    OR NOT private.is_active_group_member(v_post.group_id)
  THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF v_post.removed_at IS NOT NULL THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.zine_pages WHERE post_id = p_post_id) THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  UPDATE public.posts SET removed_at = pg_catalog.now() WHERE id = p_post_id;
END;
$function$;

-- Same as before, except that removed posts are ignored when deciding the
-- kind. The daily limit still counts them, so removing does not reset it.
CREATE OR REPLACE FUNCTION public.create_post(p_post_id uuid, p_group_id uuid)
RETURNS public.posts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_today date;
  v_path text;
  v_kind text;
  v_post public.posts%ROWTYPE;
BEGIN
  IF v_user IS NULL OR p_post_id IS NULL OR NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  SELECT * INTO v_post FROM public.posts WHERE id = p_post_id;
  IF FOUND THEN
    IF v_post.author_id = v_user AND v_post.group_id = p_group_id AND v_post.removed_at IS NULL THEN
      RETURN v_post;
    END IF;
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  v_today := public.group_today(p_group_id);
  v_path := p_group_id::text || '/' || p_post_id::text;
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects WHERE bucket_id = 'group-photos' AND name = v_path
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF (
    SELECT pg_catalog.count(*) FROM public.posts
    WHERE group_id = p_group_id AND author_id = v_user AND group_local_date = v_today
  ) >= 10 THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  v_kind := CASE WHEN EXISTS (
    SELECT 1 FROM public.posts
    WHERE group_id = p_group_id AND author_id = v_user
      AND group_local_date = v_today AND kind = 'theme' AND removed_at IS NULL
  ) THEN 'other' ELSE 'theme' END;

  BEGIN
    INSERT INTO public.posts (id, group_id, group_local_date, author_id, kind, object_path)
    VALUES (p_post_id, p_group_id, v_today, v_user, v_kind, v_path)
    RETURNING * INTO v_post;
  EXCEPTION WHEN unique_violation THEN
    -- A concurrent first post of the day won the Theme slot.
    INSERT INTO public.posts (id, group_id, group_local_date, author_id, kind, object_path)
    VALUES (p_post_id, p_group_id, v_today, v_user, 'other', v_path)
    RETURNING * INTO v_post;
  END;
  RETURN v_post;
END;
$function$;

-- Same as before, except that a removed post cannot become a Page. The posts
-- are locked while the Pages are created, so a removal cannot slip in between.
CREATE OR REPLACE FUNCTION public.create_zine(
  p_zine_id uuid, p_group_id uuid, p_title text, p_post_ids uuid[])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_title text := private.normalize_label(p_title, 30);
  v_count integer := coalesce(pg_catalog.cardinality(p_post_ids), 0);
  v_existing public.zines%ROWTYPE;
BEGIN
  IF v_user IS NULL OR p_zine_id IS NULL OR NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  SELECT * INTO v_existing FROM public.zines WHERE id = p_zine_id;
  IF FOUND THEN
    IF v_existing.created_by = v_user AND v_existing.group_id = p_group_id THEN
      RETURN v_existing.id;
    END IF;
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF v_title IS NULL OR v_count < 1 OR v_count > 8
    OR (SELECT pg_catalog.count(DISTINCT post_id) FROM pg_catalog.unnest(p_post_ids) AS post_id) <> v_count
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  -- Every page must be a visible post of this same Group.
  PERFORM 1 FROM public.posts
  WHERE id = ANY (p_post_ids) AND group_id = p_group_id AND removed_at IS NULL
  FOR SHARE;
  IF (
    SELECT pg_catalog.count(*) FROM public.posts
    WHERE id = ANY (p_post_ids) AND group_id = p_group_id AND removed_at IS NULL
  ) <> v_count THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  INSERT INTO public.zines (id, group_id, title, created_by)
  VALUES (p_zine_id, p_group_id, v_title, v_user);
  INSERT INTO public.zine_pages (zine_id, group_id, position, post_id, decoration)
  SELECT p_zine_id, p_group_id, selected.position::integer, selected.post_id,
    '{"bundledStickerPlacements":[],"doodleLayer":{"schemaVersion":1,"coordinateSpace":"page-normalized-top-left-v1","fixedPenVersion":"beta-fixed-pen-v1","styleToken":"doodle-fixed-pen-v1","strokes":[]}}'::jsonb
  FROM pg_catalog.unnest(p_post_ids) WITH ORDINALITY AS selected(post_id, position);
  RETURN p_zine_id;
END;
$function$;

CREATE FUNCTION public.rename_zine(p_zine_id uuid, p_title text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_title text := private.normalize_label(p_title, 30);
  v_zine public.zines%ROWTYPE;
BEGIN
  SELECT * INTO v_zine FROM public.zines WHERE id = p_zine_id FOR UPDATE;
  IF v_user IS NULL OR NOT FOUND OR NOT private.is_active_group_member(v_zine.group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF v_title IS NULL OR v_zine.status <> 'editing' THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF v_zine.title = v_title THEN
    RETURN v_zine.revision;
  END IF;

  UPDATE public.zines SET title = v_title, revision = revision + 1
  WHERE id = p_zine_id
  RETURNING * INTO v_zine;
  DELETE FROM public.zine_approvals WHERE zine_id = p_zine_id;
  RETURN v_zine.revision;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.remove_post(uuid), public.rename_zine(uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.remove_post(uuid), public.rename_zine(uuid, text)
  TO authenticated;

COMMIT;
