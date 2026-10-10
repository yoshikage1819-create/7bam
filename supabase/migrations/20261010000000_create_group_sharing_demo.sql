-- Group sharing demo slice (2026-10-10, Product Owner approved demo scope).
-- Reads go through SELECT-only RLS keyed on private.is_active_group_member.
-- Every write goes through a SECURITY DEFINER function with an empty
-- search_path that resolves the caller from auth.uid(); authenticated has no
-- direct INSERT / UPDATE / DELETE on any table. Unauthorized and nonexistent
-- targets raise the same metadata-free NOT_FOUND.
BEGIN;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE public.group_details (
  group_id uuid PRIMARY KEY REFERENCES private.groups(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  timezone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.group_members (
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 20),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, member_id)
);

CREATE TABLE private.invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  token_hash text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  claimed_by uuid REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  claimed_at timestamptz,
  revoked_at timestamptz
);

CREATE INDEX invites_group_id_idx ON private.invites (group_id);

ALTER TABLE public.posts
  ADD COLUMN author_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  ADD COLUMN kind text NOT NULL CHECK (kind IN ('theme', 'other')),
  ADD COLUMN object_path text NOT NULL UNIQUE,
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX posts_group_id_idx ON public.posts (group_id, group_local_date);

-- One Theme post per author per Group local day; later posts are Other.
CREATE UNIQUE INDEX posts_one_theme_per_author_day
  ON public.posts (group_id, author_id, group_local_date)
  WHERE kind = 'theme';

CREATE TABLE public.zines (
  id uuid PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 30),
  status text NOT NULL DEFAULT 'editing' CHECK (status IN ('editing', 'completed')),
  revision integer NOT NULL DEFAULT 1,
  created_by uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX zines_group_id_idx ON public.zines (group_id);

CREATE TABLE public.zine_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zine_id uuid NOT NULL REFERENCES public.zines(id) ON DELETE RESTRICT,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 8),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE RESTRICT,
  decoration jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  lock_holder uuid REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  lock_expires_at timestamptz,
  UNIQUE (zine_id, position)
);

CREATE INDEX zine_pages_group_id_idx ON public.zine_pages (group_id);

CREATE TABLE public.zine_approvals (
  zine_id uuid NOT NULL REFERENCES public.zines(id) ON DELETE RESTRICT,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  zine_revision integer NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (zine_id, member_id)
);

CREATE INDEX zine_approvals_group_id_idx ON public.zine_approvals (group_id);

-- ---------------------------------------------------------------------------
-- Read access: active Members of the owning Group only
-- ---------------------------------------------------------------------------

ALTER TABLE public.group_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zine_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zine_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY group_details_read_for_active_members ON public.group_details
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));
CREATE POLICY group_members_read_for_active_members ON public.group_members
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));
CREATE POLICY zines_read_for_active_members ON public.zines
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));
CREATE POLICY zine_pages_read_for_active_members ON public.zine_pages
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));
CREATE POLICY zine_approvals_read_for_active_members ON public.zine_approvals
  FOR SELECT TO authenticated USING (private.is_active_group_member(group_id));

REVOKE ALL PRIVILEGES ON TABLE
  public.group_details, public.group_members, public.zines,
  public.zine_pages, public.zine_approvals
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE
  public.group_details, public.group_members, public.zines,
  public.zine_pages, public.zine_approvals
  TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE private.invites
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Private Storage: one object per post at <group_id>/<post_id>
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('group-photos', 'group-photos', false, 1048576, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;

-- Returns NULL for any path that is not exactly <uuid>/<uuid>, so the
-- membership helper fails closed instead of raising on a bad cast.
CREATE FUNCTION private.storage_path_group_id(object_name text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
BEGIN
  IF object_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN pg_catalog.split_part(object_name, '/', 1)::uuid;
END;
$function$;

REVOKE EXECUTE ON FUNCTION private.storage_path_group_id(text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION private.storage_path_group_id(text) TO authenticated;

CREATE POLICY group_photos_read_for_active_members ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'group-photos'
    AND private.is_active_group_member(private.storage_path_group_id(name))
  );

CREATE POLICY group_photos_insert_for_active_members ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'group-photos'
    AND private.is_active_group_member(private.storage_path_group_id(name))
  );

-- ---------------------------------------------------------------------------
-- Internal helpers (never granted to API roles)
-- ---------------------------------------------------------------------------

CREATE FUNCTION private.current_domain_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT domain_user.id
  FROM private.domain_users AS domain_user
  WHERE domain_user.auth_user_id = auth.uid();
$function$;

REVOKE EXECUTE ON FUNCTION private.current_domain_user_id()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.normalize_label(value text, max_length integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN cleaned = '' OR pg_catalog.char_length(cleaned) > max_length THEN NULL
    ELSE cleaned
  END
  FROM (
    SELECT pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(value, ''), '\s+', ' ', 'g')) AS cleaned
  ) AS normalized;
$function$;

REVOKE EXECUTE ON FUNCTION private.normalize_label(text, integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Write functions
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.bootstrap_user()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_auth uuid := auth.uid();
  v_user uuid;
BEGIN
  IF v_auth IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  INSERT INTO private.domain_users (auth_user_id)
  VALUES (v_auth)
  ON CONFLICT (auth_user_id) DO NOTHING;
  SELECT id INTO v_user FROM private.domain_users WHERE auth_user_id = v_auth;
  RETURN v_user;
END;
$function$;

CREATE FUNCTION public.create_group(p_name text, p_display_name text, p_timezone text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := public.bootstrap_user();
  v_name text := private.normalize_label(p_name, 40);
  v_display_name text := private.normalize_label(p_display_name, 20);
  v_group uuid;
BEGIN
  IF v_name IS NULL OR v_display_name IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_timezone
  ) THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF (
    SELECT pg_catalog.count(*) FROM private.current_memberships
    WHERE user_id = v_user AND is_active
  ) >= 5 THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  INSERT INTO private.groups DEFAULT VALUES RETURNING id INTO v_group;
  INSERT INTO public.groups (id) VALUES (v_group);
  INSERT INTO public.group_details (group_id, name, timezone)
  VALUES (v_group, v_name, p_timezone);
  INSERT INTO private.current_memberships (user_id, group_id, is_active)
  VALUES (v_user, v_group, true);
  INSERT INTO public.group_members (group_id, member_id, display_name)
  VALUES (v_group, v_user, v_display_name);
  RETURN v_group;
END;
$function$;

-- Any active Member may invite. The raw token is returned once and only its
-- hash is stored; each invite admits one person and expires after 7 days.
CREATE FUNCTION public.create_invite(p_group_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_token text;
BEGIN
  IF v_user IS NULL OR NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF (
    SELECT pg_catalog.count(*) FROM private.invites
    WHERE group_id = p_group_id
      AND claimed_by IS NULL AND revoked_at IS NULL AND expires_at > pg_catalog.now()
  ) >= 20 THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  v_token := pg_catalog.replace(
    pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', '');
  INSERT INTO private.invites (group_id, token_hash, created_by, expires_at)
  VALUES (
    p_group_id,
    pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_token, 'UTF8')), 'hex'),
    v_user,
    pg_catalog.now() + interval '7 days'
  );
  RETURN v_token;
END;
$function$;

CREATE FUNCTION public.claim_invite(p_token text, p_display_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := public.bootstrap_user();
  v_display_name text := private.normalize_label(p_display_name, 20);
  v_invite private.invites%ROWTYPE;
  v_membership_active boolean;
BEGIN
  IF v_display_name IS NULL THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  SELECT * INTO v_invite FROM private.invites
  WHERE token_hash = pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
  FOR UPDATE;

  -- Unknown, revoked, expired, and already-used invites are indistinguishable.
  IF NOT FOUND
    OR v_invite.revoked_at IS NOT NULL
    OR (v_invite.claimed_by IS NOT NULL AND v_invite.claimed_by <> v_user)
    OR (v_invite.claimed_by IS NULL AND v_invite.expires_at <= pg_catalog.now())
  THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF v_invite.claimed_by = v_user THEN
    RETURN v_invite.group_id;
  END IF;

  SELECT is_active INTO v_membership_active FROM private.current_memberships
  WHERE user_id = v_user AND group_id = v_invite.group_id;
  IF FOUND THEN
    -- An existing Member keeps the invite unused; a nonactive Membership is
    -- never reactivated here.
    IF v_membership_active THEN
      RETURN v_invite.group_id;
    END IF;
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF (
    SELECT pg_catalog.count(*) FROM private.current_memberships
    WHERE group_id = v_invite.group_id AND is_active
  ) >= 20 OR (
    SELECT pg_catalog.count(*) FROM private.current_memberships
    WHERE user_id = v_user AND is_active
  ) >= 5 THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  INSERT INTO private.current_memberships (user_id, group_id, is_active)
  VALUES (v_user, v_invite.group_id, true);
  INSERT INTO public.group_members (group_id, member_id, display_name)
  VALUES (v_invite.group_id, v_user, v_display_name);
  UPDATE private.invites
  SET claimed_by = v_user, claimed_at = pg_catalog.now()
  WHERE id = v_invite.id;
  RETURN v_invite.group_id;
END;
$function$;

-- The Group local date is computed here from the Group's fixed timezone and
-- the Server clock; the client never supplies a date or a post kind.
CREATE FUNCTION public.group_today(p_group_id uuid)
RETURNS date
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_timezone text;
BEGIN
  IF NOT private.is_active_group_member(p_group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  SELECT timezone INTO v_timezone FROM public.group_details WHERE group_id = p_group_id;
  IF v_timezone IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  RETURN (pg_catalog.now() AT TIME ZONE v_timezone)::date;
END;
$function$;

-- Call after uploading the photo to <group_id>/<post_id>. Re-sending the same
-- post id returns the existing post instead of creating a second one.
CREATE FUNCTION public.create_post(p_post_id uuid, p_group_id uuid)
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
    IF v_post.author_id = v_user AND v_post.group_id = p_group_id THEN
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
      AND group_local_date = v_today AND kind = 'theme'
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

CREATE FUNCTION public.create_zine(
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
  -- Every page must be a post of this same Group.
  IF (
    SELECT pg_catalog.count(*) FROM public.posts
    WHERE id = ANY (p_post_ids) AND group_id = p_group_id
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

-- Page-level lock with a 60 second lease. Calling again as the holder renews
-- it (heartbeat). An expired lease can be taken over by another Member.
CREATE FUNCTION public.acquire_page_lock(p_page_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_page public.zine_pages%ROWTYPE;
  v_status text;
  v_acquired boolean := false;
BEGIN
  SELECT * INTO v_page FROM public.zine_pages WHERE id = p_page_id FOR UPDATE;
  IF v_user IS NULL OR NOT FOUND OR NOT private.is_active_group_member(v_page.group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  SELECT status INTO v_status FROM public.zines WHERE id = v_page.zine_id;

  IF v_status = 'editing' AND (
    v_page.lock_holder IS NULL
    OR v_page.lock_holder = v_user
    OR v_page.lock_expires_at <= pg_catalog.now()
  ) THEN
    UPDATE public.zine_pages
    SET lock_holder = v_user, lock_expires_at = pg_catalog.now() + interval '60 seconds'
    WHERE id = p_page_id
    RETURNING * INTO v_page;
    v_acquired := true;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'acquired', v_acquired,
    'zineStatus', v_status,
    'revision', v_page.revision,
    'decoration', v_page.decoration,
    'lockHolder', v_page.lock_holder,
    'lockExpiresAt', v_page.lock_expires_at
  );
END;
$function$;

CREATE FUNCTION public.release_page_lock(p_page_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
BEGIN
  UPDATE public.zine_pages
  SET lock_holder = NULL, lock_expires_at = NULL
  WHERE id = p_page_id AND lock_holder = v_user
    AND private.is_active_group_member(group_id);
END;
$function$;

-- Saves only for the current lock holder at the expected revision. A save
-- changes the ZINE revision, which invalidates every earlier approval.
CREATE FUNCTION public.save_page(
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
  -- Shape only: exactly the two layers a Page has, with bounded counts. The
  -- client still validates every field when it reads a Page back.
  IF NOT (p_decoration ?& ARRAY['bundledStickerPlacements', 'doodleLayer'])
    OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(p_decoration)) <> 2
    OR pg_catalog.jsonb_typeof(p_decoration -> 'bundledStickerPlacements') <> 'array'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'doodleLayer') <> 'object'
    OR pg_catalog.jsonb_typeof(p_decoration -> 'doodleLayer' -> 'strokes') IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF pg_catalog.jsonb_array_length(p_decoration -> 'bundledStickerPlacements') > 200
    OR pg_catalog.jsonb_array_length(p_decoration -> 'doodleLayer' -> 'strokes') > 2000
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

-- A Member can only approve for themselves. The ZINE completes in the same
-- transaction as the last missing approval of the current revision.
CREATE FUNCTION public.approve_zine(p_zine_id uuid, p_zine_revision integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_zine public.zines%ROWTYPE;
  v_reason text;
  v_required integer;
  v_approved integer;
BEGIN
  SELECT * INTO v_zine FROM public.zines WHERE id = p_zine_id FOR UPDATE;
  IF v_user IS NULL OR NOT FOUND OR NOT private.is_active_group_member(v_zine.group_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  v_reason := CASE
    WHEN v_zine.status = 'completed' THEN 'completed'
    WHEN v_zine.revision <> p_zine_revision THEN 'stale-revision'
    ELSE NULL
  END;
  -- Page locks do not block an approval: a Member who only has the Editor
  -- open holds one too. An edit that is saved afterwards changes the
  -- revision, which already withdraws every approval given before it.

  IF v_reason IS NULL THEN
    INSERT INTO public.zine_approvals (zine_id, group_id, member_id, zine_revision)
    VALUES (p_zine_id, v_zine.group_id, v_user, v_zine.revision)
    ON CONFLICT (zine_id, member_id)
    DO UPDATE SET zine_revision = EXCLUDED.zine_revision, approved_at = pg_catalog.now();
  END IF;

  SELECT pg_catalog.count(*) INTO v_required FROM private.current_memberships
  WHERE group_id = v_zine.group_id AND is_active;
  SELECT pg_catalog.count(*) INTO v_approved
  FROM public.zine_approvals AS approval
  INNER JOIN private.current_memberships AS membership
    ON membership.user_id = approval.member_id
    AND membership.group_id = approval.group_id
    AND membership.is_active
  WHERE approval.zine_id = p_zine_id AND approval.zine_revision = v_zine.revision;

  IF v_reason IS NULL AND v_required > 0 AND v_approved >= v_required THEN
    UPDATE public.zines
    SET status = 'completed', completed_at = pg_catalog.now()
    WHERE id = p_zine_id
    RETURNING * INTO v_zine;
    UPDATE public.zine_pages
    SET lock_holder = NULL, lock_expires_at = NULL
    WHERE zine_id = p_zine_id;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'status', v_zine.status,
    'reason', v_reason,
    'approved', v_approved,
    'required', v_required
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION
  public.bootstrap_user(),
  public.create_group(text, text, text),
  public.create_invite(uuid),
  public.claim_invite(text, text),
  public.group_today(uuid),
  public.create_post(uuid, uuid),
  public.create_zine(uuid, uuid, text, uuid[]),
  public.acquire_page_lock(uuid),
  public.release_page_lock(uuid),
  public.save_page(uuid, integer, jsonb),
  public.approve_zine(uuid, integer)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  public.bootstrap_user(),
  public.create_group(text, text, text),
  public.create_invite(uuid),
  public.claim_invite(text, text),
  public.group_today(uuid),
  public.create_post(uuid, uuid),
  public.create_zine(uuid, uuid, text, uuid[]),
  public.acquire_page_lock(uuid),
  public.release_page_lock(uuid),
  public.save_page(uuid, integer, jsonb),
  public.approve_zine(uuid, integer)
  TO authenticated;

COMMIT;
