-- Group icon, adding photos to a ZINE, reactions, and one profile per person
-- (2026-10-15, Product Owner requests after trying the demo on a phone).
--
-- Group icon: any active Member can set it (DEC-019: name, colour and icon
-- are editable by every Member).
--
-- add_zine_pages: photos can be added to a ZINE that is still being edited.
-- It changes what Members approve, so it raises the revision and withdraws
-- approvals, like a Page save.
--
-- Reactions: one reaction per Member per post, from a fixed set. Members see
-- who reacted with what. Nothing here counts, ranks, or orders by reactions
-- (principle: nobody is compared by popularity).
--
-- Profile: a person has one name and one icon, shown in every Group they
-- are in. The icon photo lives in a folder of its own (<user id>/<uuid>)
-- that is readable only by people who share an active Group with its owner.
BEGIN;

-- ---------------------------------------------------------------------------
-- Group icon
-- ---------------------------------------------------------------------------

ALTER TABLE public.group_details
  ADD COLUMN icon_path text
  CHECK (
    icon_path IS NULL
    OR icon_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  );

-- Call after uploading the photo to <group_id>/<icon_id>. NULL clears it.
CREATE FUNCTION public.set_group_icon(p_group_id uuid, p_icon_id uuid)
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
  IF p_icon_id IS NOT NULL THEN
    v_path := p_group_id::text || '/' || p_icon_id::text;
    IF NOT EXISTS (
      SELECT 1 FROM storage.objects WHERE bucket_id = 'group-photos' AND name = v_path
    ) THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
    IF EXISTS (SELECT 1 FROM public.posts WHERE object_path = v_path) THEN
      RAISE EXCEPTION 'INVALID_INPUT';
    END IF;
  END IF;
  UPDATE public.group_details SET icon_path = v_path WHERE group_id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  RETURN v_path;
END;
$function$;

-- ---------------------------------------------------------------------------
-- Adding photos to a ZINE that is still being edited
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.add_zine_pages(p_zine_id uuid, p_post_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_zine public.zines%ROWTYPE;
  v_count integer := coalesce(pg_catalog.cardinality(p_post_ids), 0);
  v_existing integer;
BEGIN
  SELECT * INTO v_zine FROM public.zines WHERE id = p_zine_id FOR UPDATE;
  IF v_user IS NULL OR NOT FOUND OR NOT private.is_active_group_member(v_zine.group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF v_zine.status <> 'editing' OR v_count < 1
    OR (SELECT pg_catalog.count(DISTINCT post_id) FROM pg_catalog.unnest(p_post_ids) AS post_id) <> v_count
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  SELECT pg_catalog.count(*) INTO v_existing FROM public.zine_pages WHERE zine_id = p_zine_id;
  IF v_existing + v_count > 8 THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;
  -- A photo is one Page of a ZINE at most.
  IF EXISTS (
    SELECT 1 FROM public.zine_pages WHERE zine_id = p_zine_id AND post_id = ANY (p_post_ids)
  ) THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  -- Every new Page must be a visible post of this same Group; the posts are
  -- locked so none can be taken back in between.
  PERFORM 1 FROM public.posts
  WHERE id = ANY (p_post_ids) AND group_id = v_zine.group_id AND removed_at IS NULL
  FOR SHARE;
  IF (
    SELECT pg_catalog.count(*) FROM public.posts
    WHERE id = ANY (p_post_ids) AND group_id = v_zine.group_id AND removed_at IS NULL
  ) <> v_count THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  INSERT INTO public.zine_pages (zine_id, group_id, position, post_id, decoration)
  SELECT p_zine_id, v_zine.group_id, v_existing + selected.position::integer, selected.post_id,
    '{"bundledStickerPlacements":[],"doodleLayer":{"schemaVersion":1,"coordinateSpace":"page-normalized-top-left-v1","fixedPenVersion":"beta-fixed-pen-v1","styleToken":"doodle-fixed-pen-v1","strokes":[]}}'::jsonb
  FROM pg_catalog.unnest(p_post_ids) WITH ORDINALITY AS selected(post_id, position);

  UPDATE public.zines SET revision = revision + 1 WHERE id = p_zine_id RETURNING * INTO v_zine;
  DELETE FROM public.zine_approvals WHERE zine_id = p_zine_id;
  RETURN v_zine.revision;
END;
$function$;

-- ---------------------------------------------------------------------------
-- Reactions
-- ---------------------------------------------------------------------------

CREATE TABLE public.post_reactions (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  emoji text NOT NULL CHECK (emoji IN ('❤️', '😂', '😮', '👏', '🔥', '🥹')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, member_id)
);

CREATE INDEX post_reactions_group_idx ON public.post_reactions (group_id);

ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY post_reactions_read_for_active_members ON public.post_reactions
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));
REVOKE ALL PRIVILEGES ON TABLE public.post_reactions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.post_reactions TO authenticated;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('post', 'zine_created', 'zine_completed', 'member_joined', 'reaction'));

-- NULL or an empty string takes the caller's reaction away. The author of
-- the post is told once per Member when a reaction first appears, never for
-- a change of emoji and never for their own.
CREATE FUNCTION public.set_post_reaction(p_post_id uuid, p_emoji text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_post public.posts%ROWTYPE;
  v_is_new boolean;
BEGIN
  SELECT * INTO v_post FROM public.posts WHERE id = p_post_id;
  IF v_user IS NULL OR NOT FOUND OR v_post.removed_at IS NOT NULL
    OR NOT private.is_active_group_member(v_post.group_id)
  THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF p_emoji IS NULL OR p_emoji = '' THEN
    DELETE FROM public.post_reactions WHERE post_id = p_post_id AND member_id = v_user;
    RETURN;
  END IF;
  IF p_emoji NOT IN ('❤️', '😂', '😮', '👏', '🔥', '🥹') THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  v_is_new := NOT EXISTS (
    SELECT 1 FROM public.post_reactions WHERE post_id = p_post_id AND member_id = v_user
  );
  INSERT INTO public.post_reactions (post_id, member_id, group_id, emoji)
  VALUES (p_post_id, v_user, v_post.group_id, p_emoji)
  ON CONFLICT (post_id, member_id) DO UPDATE SET emoji = EXCLUDED.emoji;

  IF v_is_new AND v_post.author_id <> v_user AND EXISTS (
    SELECT 1 FROM private.current_memberships
    WHERE user_id = v_post.author_id AND group_id = v_post.group_id AND is_active
  ) AND NOT EXISTS (
    -- Taking a reaction away and giving it again does not notify twice.
    SELECT 1 FROM public.notifications
    WHERE kind = 'reaction' AND post_id = p_post_id AND actor_id = v_user
  ) THEN
    INSERT INTO public.notifications (recipient_id, group_id, kind, actor_id, post_id)
    VALUES (v_post.author_id, v_post.group_id, 'reaction', v_user, p_post_id);
  END IF;
END;
$function$;

-- Same as before, with the sentence for a reaction.
CREATE OR REPLACE FUNCTION public.claim_push_delivery(p_notification_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_note public.notifications%ROWTYPE;
  v_group_name text;
  v_actor text;
  v_zine_title text;
  v_body text;
  v_subscriptions jsonb;
BEGIN
  UPDATE public.notifications
  SET pushed_at = pg_catalog.now()
  WHERE id = p_notification_id AND pushed_at IS NULL
  RETURNING * INTO v_note;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM private.current_memberships
    WHERE user_id = v_note.recipient_id AND group_id = v_note.group_id AND is_active
  ) OR EXISTS (
    SELECT 1 FROM public.posts WHERE id = v_note.post_id AND removed_at IS NOT NULL
  ) THEN
    RETURN NULL;
  END IF;

  SELECT name INTO v_group_name FROM public.group_details WHERE group_id = v_note.group_id;
  SELECT display_name INTO v_actor FROM public.group_members
  WHERE group_id = v_note.group_id AND member_id = v_note.actor_id;
  SELECT title INTO v_zine_title FROM public.zines WHERE id = v_note.zine_id;

  v_body := CASE v_note.kind
    WHEN 'post' THEN coalesce(v_actor, 'メンバー') || 'さんが写真を投稿しました'
    WHEN 'zine_created' THEN coalesce(v_actor, 'メンバー') || 'さんがZINE「' || coalesce(v_zine_title, 'ZINE') || '」を作りはじめました'
    WHEN 'zine_completed' THEN 'ZINE「' || coalesce(v_zine_title, 'ZINE') || '」が完成しました'
    WHEN 'member_joined' THEN coalesce(v_actor, 'メンバー') || 'さんがグループに参加しました'
    WHEN 'reaction' THEN coalesce(v_actor, 'メンバー') || 'さんがあなたの写真にリアクションしました'
    ELSE 'あたらしいお知らせがあります'
  END;

  SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'endpoint', subscription.endpoint,
    'p256dh', subscription.p256dh,
    'auth', subscription.auth
  )), '[]'::jsonb)
  INTO v_subscriptions
  FROM private.push_subscriptions AS subscription
  WHERE subscription.user_id = v_note.recipient_id;

  RETURN pg_catalog.jsonb_build_object(
    'title', coalesce(v_group_name, '7bam'),
    'body', v_body,
    'url', '.',
    'tag', v_note.id,
    'subscriptions', v_subscriptions
  );
END;
$function$;

-- ---------------------------------------------------------------------------
-- One profile per person
-- ---------------------------------------------------------------------------

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 20),
  avatar_path text CHECK (
    avatar_path IS NULL
    OR avatar_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  )
);

-- No policy: read and written only through the functions below. Other
-- Members see a person's name and icon through group_members.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM PUBLIC, anon, authenticated, service_role;

-- Everyone who is already here gets the name they first chose, in every
-- Group. Icons set so far stay where they are until the person sets one again.
INSERT INTO public.profiles (user_id, display_name)
SELECT DISTINCT ON (member.member_id) member.member_id, member.display_name
FROM public.group_members AS member
ORDER BY member.member_id, member.joined_at, member.group_id;

UPDATE public.group_members AS member
SET display_name = profile.display_name
FROM public.profiles AS profile
WHERE profile.user_id = member.member_id AND member.display_name <> profile.display_name;

-- A new membership shows the person's profile; the first one creates it.
CREATE FUNCTION private.apply_profile_to_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_profile public.profiles%ROWTYPE;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE user_id = NEW.member_id;
  IF FOUND THEN
    NEW.display_name := v_profile.display_name;
    NEW.avatar_path := v_profile.avatar_path;
  ELSE
    INSERT INTO public.profiles (user_id, display_name) VALUES (NEW.member_id, NEW.display_name);
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION private.apply_profile_to_membership()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER group_members_apply_profile
  BEFORE INSERT ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION private.apply_profile_to_membership();

-- The caller's own profile, or NULL before they have joined any Group.
CREATE FUNCTION public.get_profile()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT pg_catalog.jsonb_build_object(
    'display_name', profile.display_name,
    'avatar_path', profile.avatar_path
  )
  FROM public.profiles AS profile
  WHERE profile.user_id = private.current_domain_user_id();
$function$;

CREATE FUNCTION public.set_profile_name(p_display_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_name text := private.normalize_label(p_display_name, 20);
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF v_name IS NULL THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  INSERT INTO public.profiles (user_id, display_name) VALUES (v_user, v_name)
  ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name;
  UPDATE public.group_members SET display_name = v_name WHERE member_id = v_user;
  RETURN v_name;
END;
$function$;

-- Call after uploading the photo to <own user id>/<avatar_id>. NULL clears
-- the icon. The same icon is then shown in every Group the person is in.
CREATE FUNCTION public.set_profile_avatar(p_avatar_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_path text;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = v_user) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_avatar_id IS NOT NULL THEN
    v_path := v_user::text || '/' || p_avatar_id::text;
    IF NOT EXISTS (
      SELECT 1 FROM storage.objects WHERE bucket_id = 'group-photos' AND name = v_path
    ) THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
  END IF;
  UPDATE public.profiles SET avatar_path = v_path WHERE user_id = v_user;
  UPDATE public.group_members SET avatar_path = v_path WHERE member_id = v_user;
  RETURN v_path;
END;
$function$;

-- Storage: a person's own folder. Only the owner writes to it; it is read by
-- the owner and by people who share an active Group with them.
CREATE FUNCTION private.storage_path_is_own(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.storage_path_group_id(object_name) IS NOT NULL
    AND private.storage_path_group_id(object_name) = private.current_domain_user_id();
$function$;

CREATE FUNCTION private.storage_path_owner_is_visible(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.storage_path_group_id(object_name) IS NOT NULL AND (
    private.storage_path_group_id(object_name) = private.current_domain_user_id()
    OR EXISTS (
      SELECT 1
      FROM private.current_memberships AS theirs
      INNER JOIN private.current_memberships AS mine
        ON mine.group_id = theirs.group_id AND mine.is_active
      WHERE theirs.user_id = private.storage_path_group_id(object_name)
        AND theirs.is_active
        AND mine.user_id = private.current_domain_user_id()
    )
  );
$function$;

REVOKE EXECUTE ON FUNCTION
  private.storage_path_is_own(text), private.storage_path_owner_is_visible(text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  private.storage_path_is_own(text), private.storage_path_owner_is_visible(text)
  TO authenticated;

CREATE POLICY profile_photos_read_for_shared_groups ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'group-photos' AND private.storage_path_owner_is_visible(name));

CREATE POLICY profile_photos_insert_for_owner ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'group-photos' AND private.storage_path_is_own(name));

REVOKE EXECUTE ON FUNCTION
  public.set_group_icon(uuid, uuid),
  public.add_zine_pages(uuid, uuid[]),
  public.set_post_reaction(uuid, text),
  public.get_profile(),
  public.set_profile_name(text),
  public.set_profile_avatar(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  public.set_group_icon(uuid, uuid),
  public.add_zine_pages(uuid, uuid[]),
  public.set_post_reaction(uuid, text),
  public.get_profile(),
  public.set_profile_name(text),
  public.set_profile_avatar(uuid)
  TO authenticated;

COMMIT;
