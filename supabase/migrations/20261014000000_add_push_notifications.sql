-- Push notifications (2026-10-14, Product Owner request).
--
-- A Member can register the push subscription of a browser. When a
-- notification row is written for them, the database asks the Edge Function
-- `send-push` to deliver it. The function is the only caller of the two
-- service functions below; it learns nothing but the text to show and the
-- subscriptions of that one recipient.
--
-- The text of a push is the same sentence the app shows in its notification
-- list: what happened and in which Group, never a photo, a caption, or a count.
BEGIN;

-- ---------------------------------------------------------------------------
-- Subscriptions
-- ---------------------------------------------------------------------------

CREATE TABLE private.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  endpoint text NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND char_length(endpoint) <= 1000),
  p256dh text NOT NULL CHECK (p256dh ~ '^[A-Za-z0-9_-]{20,200}$'),
  auth text NOT NULL CHECK (auth ~ '^[A-Za-z0-9_-]{8,100}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_subscriptions_user_idx ON private.push_subscriptions (user_id);

REVOKE ALL PRIVILEGES ON TABLE private.push_subscriptions
  FROM PUBLIC, anon, authenticated, service_role;

-- Saving an endpoint again is safe. An endpoint belongs to one browser, so
-- when another Member signs in on that browser it moves to them.
CREATE FUNCTION public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_endpoint IS NULL OR p_endpoint !~ '^https://' OR pg_catalog.char_length(p_endpoint) > 1000
    OR p_p256dh IS NULL OR p_p256dh !~ '^[A-Za-z0-9_-]{20,200}$'
    OR p_auth IS NULL OR p_auth !~ '^[A-Za-z0-9_-]{8,100}$'
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF (
    SELECT pg_catalog.count(*) FROM private.push_subscriptions
    WHERE user_id = v_user AND endpoint <> p_endpoint
  ) >= 10 THEN
    RAISE EXCEPTION 'LIMIT_REACHED';
  END IF;

  INSERT INTO private.push_subscriptions (user_id, endpoint, p256dh, auth)
  VALUES (v_user, p_endpoint, p_p256dh, p_auth)
  ON CONFLICT (endpoint)
  DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth;
END;
$function$;

CREATE FUNCTION public.delete_push_subscription(p_endpoint text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  DELETE FROM private.push_subscriptions
  WHERE endpoint = p_endpoint AND user_id = private.current_domain_user_id();
$function$;

-- ---------------------------------------------------------------------------
-- Delivery
-- ---------------------------------------------------------------------------

ALTER TABLE public.notifications ADD COLUMN pushed_at timestamptz;

-- Where the database asks for a delivery. Not a secret: the function accepts
-- only the id of an existing notification and delivers each one once.
CREATE TABLE private.push_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  function_url text NOT NULL CHECK (function_url ~ '^https://')
);

REVOKE ALL PRIVILEGES ON TABLE private.push_config FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO private.push_config (function_url)
VALUES ('https://wwltxwosyestneipletn.supabase.co/functions/v1/send-push');

-- pg_net sends the request after the transaction commits, without making the
-- writer wait. Where the extension does not exist the trigger does nothing.
DO $block$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_available_extensions WHERE name = 'pg_net') THEN
    CREATE EXTENSION IF NOT EXISTS pg_net;
  END IF;
END;
$block$;

CREATE FUNCTION private.request_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_url text;
BEGIN
  -- Nothing to deliver to: no request.
  IF NOT EXISTS (
    SELECT 1 FROM private.push_subscriptions WHERE user_id = NEW.recipient_id
  ) THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc AS proc
    INNER JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = proc.pronamespace
    WHERE namespace.nspname = 'net' AND proc.proname = 'http_post'
  ) THEN
    RETURN NULL;
  END IF;
  SELECT function_url INTO v_url FROM private.push_config;
  IF v_url IS NULL THEN
    RETURN NULL;
  END IF;
  BEGIN
    EXECUTE 'SELECT net.http_post(url := $1, body := $2, headers := $3)'
    USING v_url,
      pg_catalog.jsonb_build_object('notification_id', NEW.id),
      pg_catalog.jsonb_build_object('Content-Type', 'application/json');
  EXCEPTION WHEN OTHERS THEN
    -- A push that cannot be requested must never undo the action that
    -- caused it; the notification is still in the app's list.
    NULL;
  END;
  RETURN NULL;
END;
$function$;

REVOKE EXECUTE ON FUNCTION private.request_push() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER notifications_request_push
  AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION private.request_push();

-- Called by the Edge Function with the service role. Returns the text and the
-- recipient's subscriptions for a notification that was not delivered yet and
-- marks it delivered, or NULL when there is nothing to do.
CREATE FUNCTION public.claim_push_delivery(p_notification_id uuid)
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

  -- Only for someone who is still in the Group, and not for a post that was
  -- taken back in the meantime.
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

-- Called by the Edge Function when a push service says a subscription is gone.
CREATE FUNCTION public.report_push_gone(p_endpoint text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  DELETE FROM private.push_subscriptions WHERE endpoint = p_endpoint;
$function$;

REVOKE EXECUTE ON FUNCTION
  public.save_push_subscription(text, text, text),
  public.delete_push_subscription(text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  public.save_push_subscription(text, text, text),
  public.delete_push_subscription(text)
  TO authenticated;

-- The one deliberate exception to "service_role gets nothing": these two are
-- for the Edge Function only and are not callable by any signed-in Member.
REVOKE EXECUTE ON FUNCTION
  public.claim_push_delivery(uuid),
  public.report_push_gone(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.claim_push_delivery(uuid),
  public.report_push_gone(text)
  TO service_role;

COMMIT;
