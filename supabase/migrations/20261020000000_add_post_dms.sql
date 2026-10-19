-- Messages between two people about a post (2026-10-19, Product Owner request:
-- a DM built into posts, closer to setlog and Snapchat than to a free inbox).
--
-- Product Owner choices (Telegram 256):
--   1. Messages stay; nothing disappears after viewing.
--   2. Text and emoji only.
--   3. A conversation starts only as a reply to a post, sent to its author.
--   4. No read receipt is shown to the sender. The recipient's own unread
--      state is kept only to show them a dot.
--
-- Only two people who share an active Group can write to each other, and a
-- conversation is shown only while they still do. A post a message is about
-- must be in a Group both are active in. Messages are read and written only
-- through the functions below; the table has no policy.
BEGIN;

CREATE TABLE public.dm_messages (
  id uuid PRIMARY KEY,
  sender_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  recipient_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  post_id uuid REFERENCES public.posts(id) ON DELETE RESTRICT,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CHECK (sender_id <> recipient_id)
);

-- One conversation is one unordered pair of people.
CREATE INDEX dm_messages_pair_idx ON public.dm_messages (
  LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), created_at DESC
);
CREATE INDEX dm_messages_unread_idx ON public.dm_messages (recipient_id) WHERE read_at IS NULL;

ALTER TABLE public.dm_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.dm_messages FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('post', 'zine_created', 'zine_completed', 'member_joined', 'reaction', 'theme', 'dm'));

-- A Group both people are active in, the one the first of them joined first;
-- NULL when they share none.
CREATE FUNCTION private.shared_group(p_one uuid, p_other uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT mine.group_id
  FROM private.current_memberships AS mine
  INNER JOIN private.current_memberships AS theirs
    ON theirs.group_id = mine.group_id AND theirs.user_id = p_other AND theirs.is_active
  INNER JOIN public.group_members AS member
    ON member.group_id = mine.group_id AND member.member_id = p_one
  WHERE mine.user_id = p_one AND mine.is_active
  ORDER BY member.joined_at, mine.group_id
  LIMIT 1;
$function$;

-- What a message looks like to the caller.
CREATE FUNCTION private.dm_message_json(p_message public.dm_messages, p_viewer uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT pg_catalog.jsonb_build_object(
    'id', p_message.id,
    'from_me', p_message.sender_id = p_viewer,
    'body', p_message.body,
    'created_at', p_message.created_at,
    'post', CASE WHEN p_message.post_id IS NULL THEN NULL ELSE (
      SELECT pg_catalog.jsonb_build_object(
        'id', post.id,
        'group_id', post.group_id,
        'object_path', CASE WHEN post.removed_at IS NULL THEN post.object_path END,
        'removed', post.removed_at IS NOT NULL
      )
      FROM public.posts AS post WHERE post.id = p_message.post_id
    ) END
  );
$function$;

-- Sends one message. The same id sent again (a retry) returns the first
-- message. The first message between two people must be about a post.
CREATE FUNCTION public.send_dm(
  p_message_id uuid, p_recipient_id uuid, p_body text, p_post_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_body text := pg_catalog.btrim(coalesce(p_body, ''));
  v_post public.posts%ROWTYPE;
  v_group uuid;
  v_message public.dm_messages%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_message_id IS NULL OR p_recipient_id IS NULL OR p_recipient_id = v_user
    OR pg_catalog.char_length(v_body) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  SELECT * INTO v_message FROM public.dm_messages WHERE id = p_message_id;
  IF FOUND THEN
    IF v_message.sender_id <> v_user THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
    RETURN private.dm_message_json(v_message, v_user);
  END IF;

  v_group := private.shared_group(v_user, p_recipient_id);
  IF v_group IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF p_post_id IS NOT NULL THEN
    SELECT * INTO v_post FROM public.posts WHERE id = p_post_id AND removed_at IS NULL;
    IF NOT FOUND
      OR v_post.author_id NOT IN (v_user, p_recipient_id)
      OR NOT EXISTS (
        SELECT 1 FROM private.current_memberships
        WHERE user_id = v_user AND group_id = v_post.group_id AND is_active
      )
      OR NOT EXISTS (
        SELECT 1 FROM private.current_memberships
        WHERE user_id = p_recipient_id AND group_id = v_post.group_id AND is_active
      ) THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
    v_group := v_post.group_id;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.dm_messages
    WHERE (sender_id = v_user AND recipient_id = p_recipient_id)
       OR (sender_id = p_recipient_id AND recipient_id = v_user)
  ) THEN
    -- A conversation begins as a reply to a post.
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  INSERT INTO public.dm_messages (id, sender_id, recipient_id, post_id, body)
  VALUES (p_message_id, v_user, p_recipient_id, p_post_id, v_body)
  RETURNING * INTO v_message;

  INSERT INTO public.notifications (recipient_id, group_id, kind, actor_id, post_id)
  VALUES (p_recipient_id, v_group, 'dm', v_user, p_post_id);

  RETURN private.dm_message_json(v_message, v_user);
END;
$function$;

-- The caller's conversations with people they still share a Group with,
-- newest first: who, their name and icon, the last message, whether it has
-- something the caller has not read, and the latest post talked about.
CREATE FUNCTION public.list_dm_threads()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH me AS (SELECT private.current_domain_user_id() AS id),
  mine AS (
    SELECT message.*,
      CASE WHEN message.sender_id = me.id THEN message.recipient_id ELSE message.sender_id END AS other_id
    FROM public.dm_messages AS message, me
    WHERE me.id IN (message.sender_id, message.recipient_id)
  ),
  threads AS (
    SELECT DISTINCT ON (mine.other_id) mine.other_id, mine.body, mine.created_at,
      mine.sender_id = me.id AS from_me
    FROM mine, me
    ORDER BY mine.other_id, mine.created_at DESC, mine.id DESC
  )
  SELECT coalesce(pg_catalog.jsonb_agg(item.entry ORDER BY item.created_at DESC), '[]'::jsonb)
  FROM (
    SELECT thread.created_at,
      pg_catalog.jsonb_build_object(
        'other_id', thread.other_id,
        'other_name', member.display_name,
        'other_avatar_path', member.avatar_path,
        'last_body', thread.body,
        'last_at', thread.created_at,
        'last_from_me', thread.from_me,
        'unread', EXISTS (
          SELECT 1 FROM mine
          WHERE mine.other_id = thread.other_id AND mine.recipient_id = me.id AND mine.read_at IS NULL
        ),
        'post', (
          SELECT pg_catalog.jsonb_build_object(
            'id', post.id,
            'group_id', post.group_id,
            'object_path', post.object_path
          )
          FROM mine
          INNER JOIN public.posts AS post ON post.id = mine.post_id AND post.removed_at IS NULL
          WHERE mine.other_id = thread.other_id
          ORDER BY mine.created_at DESC
          LIMIT 1
        )
      ) AS entry
    FROM threads AS thread
    CROSS JOIN me
    CROSS JOIN LATERAL (SELECT private.shared_group(me.id, thread.other_id) AS group_id) AS shared
    INNER JOIN public.group_members AS member
      ON member.group_id = shared.group_id AND member.member_id = thread.other_id
  ) AS item;
$function$;

-- The last 200 messages with one person, oldest first. Empty when the two no
-- longer share a Group.
CREATE FUNCTION public.list_dm_messages(p_other_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH me AS (SELECT private.current_domain_user_id() AS id)
  SELECT coalesce(pg_catalog.jsonb_agg(item.entry ORDER BY item.created_at, item.id), '[]'::jsonb)
  FROM (
    SELECT message.created_at, message.id, private.dm_message_json(message, me.id) AS entry
    FROM public.dm_messages AS message, me
    WHERE private.shared_group(me.id, p_other_id) IS NOT NULL
      AND ((message.sender_id = me.id AND message.recipient_id = p_other_id)
        OR (message.sender_id = p_other_id AND message.recipient_id = me.id))
    ORDER BY message.created_at DESC, message.id DESC
    LIMIT 200
  ) AS item;
$function$;

-- Marks what one person sent the caller as read, and the matching
-- notifications with it.
CREATE FUNCTION public.mark_dm_read(p_other_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  UPDATE public.dm_messages
  SET read_at = pg_catalog.now()
  WHERE recipient_id = private.current_domain_user_id()
    AND sender_id = p_other_id
    AND read_at IS NULL;
  UPDATE public.notifications
  SET read_at = pg_catalog.now()
  WHERE recipient_id = private.current_domain_user_id()
    AND actor_id = p_other_id
    AND kind = 'dm'
    AND read_at IS NULL;
$function$;

-- Same as before, without messages: they have their own list.
CREATE OR REPLACE FUNCTION public.list_notifications()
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
        'theme_date', notification.theme_date,
        'theme_slot', notification.theme_slot,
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
      AND notification.kind <> 'dm'
      AND (notification.post_id IS NULL OR post.removed_at IS NULL)
    ORDER BY notification.created_at DESC
    LIMIT 50
  ) AS item;
$function$;

-- Same as before, with the sentence for a message. The message itself is not
-- put on the lock screen, only who sent it.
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
    WHEN 'theme' THEN (CASE v_note.theme_slot WHEN 1 THEN '朝' WHEN 2 THEN '昼' ELSE '夜' END)
      || 'のテーマ「' || private.theme_title(v_note.theme_date, v_note.theme_slot) || '」がはじまりました'
    WHEN 'dm' THEN coalesce(v_actor, 'メンバー') || 'さんからメッセージが届きました'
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
    'title', CASE WHEN v_note.kind IN ('theme', 'dm') THEN '7bam' ELSE coalesce(v_group_name, '7bam') END,
    'body', v_body,
    'url', '.',
    'tag', v_note.id,
    'subscriptions', v_subscriptions
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION
  private.shared_group(uuid, uuid),
  private.dm_message_json(public.dm_messages, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION
  public.send_dm(uuid, uuid, text, uuid),
  public.list_dm_threads(),
  public.list_dm_messages(uuid),
  public.mark_dm_read(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  public.send_dm(uuid, uuid, text, uuid),
  public.list_dm_threads(),
  public.list_dm_messages(uuid),
  public.mark_dm_read(uuid)
  TO authenticated;

COMMIT;
