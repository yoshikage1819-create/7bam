-- 7bam friends demo: the look of a Page.
--
-- A Page's decoration may now carry a third part, `design`: where the photo
-- sits on the paper, whether it is shown in black and white, and a few lines
-- of type. A Page without a design is stored exactly as before.
--
-- Only save_page changes: its shape check accepts the optional `design`.
-- Everything else in the function is the same as in
-- 20261010000000_create_group_sharing_demo.sql. The function's grants are
-- kept by CREATE OR REPLACE.

CREATE OR REPLACE FUNCTION public.save_page(
  p_page_id uuid, p_expected_revision integer, p_decoration jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_page public.zine_pages%ROWTYPE;
  v_zine_id uuid;
  v_status text;
  v_reason text;
BEGIN
  -- Lock order is always ZINE first, then Page, the same as approve_zine,
  -- so a save and a completing approval cannot deadlock.
  SELECT zine_id INTO v_zine_id FROM public.zine_pages WHERE id = p_page_id;
  IF v_zine_id IS NOT NULL THEN
    SELECT status INTO v_status FROM public.zines WHERE id = v_zine_id FOR UPDATE;
  END IF;
  SELECT * INTO v_page FROM public.zine_pages WHERE id = p_page_id FOR UPDATE;
  IF v_user IS NULL OR NOT FOUND OR NOT private.is_active_group_member(v_page.group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_decoration IS NULL
    OR pg_catalog.jsonb_typeof(p_decoration) <> 'object'
    OR pg_catalog.octet_length(p_decoration::text) > 1000000
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  -- Shape only: the two layers a Page has, and optionally its design, with
  -- bounded counts. The client still validates every field when it reads a
  -- Page back.
  IF NOT (p_decoration ?& ARRAY['bundledStickerPlacements', 'doodleLayer'])
    OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(p_decoration))
      <> (CASE WHEN p_decoration ? 'design' THEN 3 ELSE 2 END)
    OR pg_catalog.jsonb_typeof(p_decoration -> 'bundledStickerPlacements') <> 'array'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'doodleLayer') <> 'object'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'doodleLayer' -> 'strokes') IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF p_decoration ? 'design' AND (
    pg_catalog.jsonb_typeof(p_decoration -> 'design') <> 'object'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'design' -> 'frame') IS DISTINCT FROM 'object'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'design' -> 'texts') IS DISTINCT FROM 'array'
    OR (p_decoration -> 'design' ->> 'paper') IS NULL
    OR (p_decoration -> 'design' ->> 'paper') NOT IN ('black', 'white')
    OR (p_decoration -> 'design' ->> 'tone') IS NULL
    OR (p_decoration -> 'design' ->> 'tone') NOT IN ('color', 'mono')
  ) THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF pg_catalog.jsonb_array_length(p_decoration -> 'bundledStickerPlacements') > 200
    OR pg_catalog.jsonb_array_length(p_decoration -> 'doodleLayer' -> 'strokes') > 2000
    OR (p_decoration ? 'design'
      AND pg_catalog.jsonb_array_length(p_decoration -> 'design' -> 'texts') > 12)
  THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  v_reason := CASE
    WHEN v_status <> 'editing' THEN 'completed'
    -- Only another Member holding the Page blocks a save. An expired own
    -- lease, or a Page nobody holds, still saves when the revision matches:
    -- a phone that slept past the lease must not lose the edit made on return.
    WHEN v_page.lock_holder IS NOT NULL AND v_page.lock_holder <> v_user THEN 'lock-lost'
    WHEN v_page.revision <> p_expected_revision THEN 'stale-revision'
    ELSE NULL
  END;

  IF v_reason IS NULL THEN
    UPDATE public.zine_pages
    SET decoration = p_decoration,
        revision = revision + 1,
        lock_holder = v_user,
        lock_expires_at = pg_catalog.now() + interval '60 seconds'
    WHERE id = p_page_id
    RETURNING * INTO v_page;
    UPDATE public.zines SET revision = revision + 1 WHERE id = v_page.zine_id;
    DELETE FROM public.zine_approvals WHERE zine_id = v_page.zine_id;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'saved', v_reason IS NULL,
    'reason', v_reason,
    'revision', v_page.revision
  );
END;
$function$;
