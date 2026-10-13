-- Theme slots, captions, and in-app notifications (2026-10-13, Product Owner
-- request).
--
-- Theme slots: a Group day has three Themes, one each for morning (before
-- 11:00), daytime (11:00-16:59) and evening (from 17:00) in the Group's fixed
-- timezone. The Server decides the slot from its own clock when a post is
-- committed, exactly as it decides the date. A Member can make one Theme post
-- per slot; any further post in that slot is Other.
--
-- Captions: a post may carry one short line of text from its author.
--
-- Notifications: rows are written by triggers when something happens in a
-- Group and are read only by their recipient through functions. They say
-- what happened, never how much: no counts, no comparisons between Members.
BEGIN;

-- ---------------------------------------------------------------------------
-- Theme slots and captions
-- ---------------------------------------------------------------------------

ALTER TABLE public.posts
  ADD COLUMN theme_slot smallint CHECK (theme_slot BETWEEN 1 AND 3),
  ADD COLUMN caption text CHECK (caption IS NULL OR char_length(caption) BETWEEN 1 AND 80);

-- Every Theme post so far belongs to the single Theme of its day.
UPDATE public.posts SET theme_slot = 1 WHERE kind = 'theme';

ALTER TABLE public.posts
  ADD CONSTRAINT posts_theme_slot_matches_kind
  CHECK ((kind = 'theme') = (theme_slot IS NOT NULL));

DROP INDEX public.posts_one_theme_per_author_day;
CREATE UNIQUE INDEX posts_one_theme_per_author_slot
  ON public.posts (group_id, author_id, group_local_date, theme_slot)
  WHERE kind = 'theme' AND removed_at IS NULL;

CREATE FUNCTION private.theme_slot_at(p_local_time timestamp)
RETURNS smallint
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT (CASE
    WHEN pg_catalog.date_part('hour', p_local_time) < 11 THEN 1
    WHEN pg_catalog.date_part('hour', p_local_time) < 17 THEN 2
    ELSE 3
  END)::smallint;
$function$;

REVOKE EXECUTE ON FUNCTION private.theme_slot_at(timestamp) FROM PUBLIC, anon, authenticated, service_role;

-- The Group's local date and current Theme slot, from the Server clock.
CREATE FUNCTION public.group_clock(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_timezone text;
  v_local timestamp;
BEGIN
  IF NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  SELECT timezone INTO v_timezone FROM public.group_details WHERE group_id = p_group_id;
  IF v_timezone IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  v_local := pg_catalog.now() AT TIME ZONE v_timezone;
  RETURN pg_catalog.jsonb_build_object(
    'local_date', v_local::date,
    'slot', private.theme_slot_at(v_local)
  );
END;
$function$;

-- Replaces create_post(uuid, uuid). The caption is optional, so a client that
-- still sends only the two ids keeps working.
DROP FUNCTION public.create_post(uuid, uuid);

CREATE FUNCTION public.create_post(p_post_id uuid, p_group_id uuid, p_caption text DEFAULT NULL)
RETURNS public.posts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_timezone text;
  v_local timestamp;
  v_today date;
  v_slot smallint;
  v_path text;
  v_caption text;
  v_is_theme boolean;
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

  -- Blank means "no caption"; too long is refused rather than cut.
  IF p_caption IS NOT NULL AND pg_catalog.btrim(p_caption) <> '' THEN
    v_caption := private.normalize_label(p_caption, 80);
    IF v_caption IS NULL THEN
      RAISE EXCEPTION 'INVALID_INPUT';
    END IF;
  END IF;

  SELECT timezone INTO v_timezone FROM public.group_details WHERE group_id = p_group_id;
  IF v_timezone IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  v_local := pg_catalog.now() AT TIME ZONE v_timezone;
  v_today := v_local::date;
  v_slot := private.theme_slot_at(v_local);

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

  v_is_theme := NOT EXISTS (
    SELECT 1 FROM public.posts
    WHERE group_id = p_group_id AND author_id = v_user AND group_local_date = v_today
      AND kind = 'theme' AND theme_slot = v_slot AND removed_at IS NULL
  );

  BEGIN
    INSERT INTO public.posts
      (id, group_id, group_local_date, author_id, kind, theme_slot, object_path, caption)
    VALUES (
      p_post_id, p_group_id, v_today, v_user,
      CASE WHEN v_is_theme THEN 'theme' ELSE 'other' END,
      CASE WHEN v_is_theme THEN v_slot ELSE NULL END,
      v_path, v_caption
    )
    RETURNING * INTO v_post;
  EXCEPTION WHEN unique_violation THEN
    -- A concurrent first post of the slot won the Theme place.
    INSERT INTO public.posts
      (id, group_id, group_local_date, author_id, kind, theme_slot, object_path, caption)
    VALUES (p_post_id, p_group_id, v_today, v_user, 'other', NULL, v_path, v_caption)
    RETURNING * INTO v_post;
  END;
  RETURN v_post;
END;
$function$;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('post', 'zine_created', 'zine_completed', 'member_joined')),
  actor_id uuid REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  post_id uuid REFERENCES public.posts(id) ON DELETE RESTRICT,
  zine_id uuid REFERENCES public.zines(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE INDEX notifications_recipient_idx ON public.notifications (recipient_id, created_at DESC);

-- No policy: nobody reads or writes this table directly. Members read their
-- own rows through the functions below.
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.notifications FROM PUBLIC, anon, authenticated, service_role;

-- One row for every active Member of the Group except the one who acted.
CREATE FUNCTION private.notify_group(
  p_group_id uuid, p_kind text, p_actor uuid, p_post_id uuid, p_zine_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  INSERT INTO public.notifications (recipient_id, group_id, kind, actor_id, post_id, zine_id)
  SELECT membership.user_id, p_group_id, p_kind, p_actor, p_post_id, p_zine_id
  FROM private.current_memberships AS membership
  WHERE membership.group_id = p_group_id
    AND membership.is_active
    AND (p_actor IS NULL OR membership.user_id <> p_actor);
$function$;

REVOKE EXECUTE ON FUNCTION private.notify_group(uuid, text, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.notify_post_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM private.notify_group(NEW.group_id, 'post', NEW.author_id, NEW.id, NULL);
  RETURN NULL;
END;
$function$;

CREATE FUNCTION private.notify_zine_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM private.notify_group(NEW.group_id, 'zine_created', NEW.created_by, NULL, NEW.id);
  RETURN NULL;
END;
$function$;

-- Everyone took part in completing a ZINE, so everyone is told.
CREATE FUNCTION private.notify_zine_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM private.notify_group(NEW.group_id, 'zine_completed', NULL, NULL, NEW.id);
  RETURN NULL;
END;
$function$;

CREATE FUNCTION private.notify_member_joined()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM private.notify_group(NEW.group_id, 'member_joined', NEW.member_id, NULL, NULL);
  RETURN NULL;
END;
$function$;

REVOKE EXECUTE ON FUNCTION
  private.notify_post_created(), private.notify_zine_created(),
  private.notify_zine_completed(), private.notify_member_joined()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER posts_notify_created
  AFTER INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION private.notify_post_created();
CREATE TRIGGER zines_notify_created
  AFTER INSERT ON public.zines
  FOR EACH ROW EXECUTE FUNCTION private.notify_zine_created();
CREATE TRIGGER zines_notify_completed
  AFTER UPDATE OF status ON public.zines
  FOR EACH ROW WHEN (OLD.status = 'editing' AND NEW.status = 'completed')
  EXECUTE FUNCTION private.notify_zine_completed();
CREATE TRIGGER group_members_notify_joined
  AFTER INSERT ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION private.notify_member_joined();

-- The caller's latest notifications in Groups they still belong to, newest
-- first. A notification about a post that was taken back is left out.
CREATE FUNCTION public.list_notifications()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT coalesce(pg_catalog.jsonb_agg(item.entry ORDER BY item.created_at DESC), '[]'::jsonb)
  FROM (
    SELECT notification.created_at,
      pg_catalog.jsonb_build_object(
        'id', notification.id,
        'group_id', notification.group_id,
        'group_name', details.name,
        'kind', notification.kind,
        'actor_name', actor.display_name,
        'post_id', notification.post_id,
        'zine_id', notification.zine_id,
        'zine_title', zine.title,
        'created_at', notification.created_at,
        'read', notification.read_at IS NOT NULL
      ) AS entry
    FROM public.notifications AS notification
    INNER JOIN private.current_memberships AS membership
      ON membership.user_id = notification.recipient_id
      AND membership.group_id = notification.group_id
      AND membership.is_active
    INNER JOIN public.group_details AS details ON details.group_id = notification.group_id
    LEFT JOIN public.group_members AS actor
      ON actor.group_id = notification.group_id AND actor.member_id = notification.actor_id
    LEFT JOIN public.posts AS post ON post.id = notification.post_id
    LEFT JOIN public.zines AS zine ON zine.id = notification.zine_id
    WHERE notification.recipient_id = private.current_domain_user_id()
      AND (notification.post_id IS NULL OR post.removed_at IS NULL)
    ORDER BY notification.created_at DESC
    LIMIT 50
  ) AS item;
$function$;

CREATE FUNCTION public.mark_notifications_read()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  UPDATE public.notifications
  SET read_at = pg_catalog.now()
  WHERE recipient_id = private.current_domain_user_id() AND read_at IS NULL;
$function$;

REVOKE EXECUTE ON FUNCTION
  public.group_clock(uuid),
  public.create_post(uuid, uuid, text),
  public.list_notifications(),
  public.mark_notifications_read()
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  public.group_clock(uuid),
  public.create_post(uuid, uuid, text),
  public.list_notifications(),
  public.mark_notifications_read()
  TO authenticated;

COMMIT;
