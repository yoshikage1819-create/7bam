-- One chat per Group, where a message can be about a photo of that Group
-- (2026-10-20, Product Owner, Telegram 265/267/269: "a group chat, with
-- conversations that mention a post", like the talk of a setlog room). It
-- replaces the two-person messages of 20261020000000_add_post_dms.sql.
--
-- Only active Members of the Group read and write its chat. Text and emoji
-- only; messages stay. A message about a photo carries the photo; once the
-- photo is taken back the message stays and the photo does not. Nothing is
-- counted, and no one is told who has read what.
--
-- The two-person functions are removed. Their table is removed only when it
-- is empty: messages written as private are never shown to a Group.
BEGIN;

DROP FUNCTION public.send_dm(uuid, uuid, text, uuid);
DROP FUNCTION public.list_dm_threads();
DROP FUNCTION public.list_dm_messages(uuid);
DROP FUNCTION public.mark_dm_read(uuid);
DROP FUNCTION private.dm_message_json(public.dm_messages, uuid);
DROP FUNCTION private.shared_group(uuid, uuid);

DO $block$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.dm_messages) THEN
    DROP TABLE public.dm_messages;
  END IF;
END;
$block$;

CREATE TABLE public.group_messages (
  id uuid PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  sender_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  post_id uuid REFERENCES public.posts(id) ON DELETE RESTRICT,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX group_messages_group_idx ON public.group_messages (group_id, created_at DESC);

-- When each person last looked at a Group's chat. Only for their own dot.
CREATE TABLE public.group_chat_reads (
  user_id uuid NOT NULL REFERENCES private.domain_users(id) ON DELETE RESTRICT,
  group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, group_id)
);

-- No policy: read and written only through the functions below.
ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_chat_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.group_messages, public.group_chat_reads
  FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('post', 'zine_created', 'zine_completed', 'member_joined', 'reaction', 'theme', 'dm', 'chat'));

-- A message as the caller sees it: who wrote it, and the photo it is about.
CREATE FUNCTION private.group_message_json(p_message public.group_messages, p_viewer uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT pg_catalog.jsonb_build_object(
    'id', p_message.id,
    'group_id', p_message.group_id,
    'sender_id', p_message.sender_id,
    'sender_name', member.display_name,
    'sender_avatar_path', member.avatar_path,
    'from_me', p_message.sender_id = p_viewer,
    'body', p_message.body,
    'created_at', p_message.created_at,
    'post', CASE WHEN p_message.post_id IS NULL THEN NULL ELSE (
      SELECT pg_catalog.jsonb_build_object(
        'id', post.id,
        'author_id', post.author_id,
        'author_name', author.display_name,
        'object_path', CASE WHEN post.removed_at IS NULL THEN post.object_path END,
        'removed', post.removed_at IS NOT NULL
      )
      FROM public.posts AS post
      LEFT JOIN public.group_members AS author
        ON author.group_id = post.group_id AND author.member_id = post.author_id
      WHERE post.id = p_message.post_id
    ) END
  )
  FROM (SELECT 1) AS one
  LEFT JOIN public.group_members AS member
    ON member.group_id = p_message.group_id AND member.member_id = p_message.sender_id;
$function$;

-- Writes one message in a Group's chat, about one of its photos or not. The
-- same id sent again (a retry) returns the first message.
CREATE FUNCTION public.send_group_message(
  p_message_id uuid, p_group_id uuid, p_body text, p_post_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
  v_body text := pg_catalog.btrim(coalesce(p_body, ''));
  v_author uuid;
  v_message public.group_messages%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_message_id IS NULL OR p_group_id IS NULL
    OR pg_catalog.char_length(v_body) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  SELECT * INTO v_message FROM public.group_messages WHERE id = p_message_id;
  IF FOUND THEN
    IF v_message.sender_id <> v_user THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
    RETURN private.group_message_json(v_message, v_user);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM private.current_memberships
    WHERE user_id = v_user AND group_id = p_group_id AND is_active
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_post_id IS NOT NULL THEN
    SELECT author_id INTO v_author FROM public.posts
    WHERE id = p_post_id AND group_id = p_group_id AND removed_at IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
  END IF;

  INSERT INTO public.group_messages (id, group_id, sender_id, post_id, body)
  VALUES (p_message_id, p_group_id, v_user, p_post_id, v_body)
  RETURNING * INTO v_message;

  -- Writing is reading: the sender has seen the chat up to now.
  INSERT INTO public.group_chat_reads (user_id, group_id, read_at)
  VALUES (v_user, p_group_id, pg_catalog.now())
  ON CONFLICT (user_id, group_id) DO UPDATE SET read_at = EXCLUDED.read_at;

  -- Everyone else active in the Group.
  PERFORM private.notify_group(p_group_id, 'chat', v_user, p_post_id, NULL);

  RETURN private.group_message_json(v_message, v_user);
END;
$function$;

-- The last 200 messages of a Group's chat, oldest first.
CREATE FUNCTION public.list_group_messages(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM private.current_memberships
    WHERE user_id = v_user AND group_id = p_group_id AND is_active
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  RETURN (
    SELECT coalesce(pg_catalog.jsonb_agg(item.entry ORDER BY item.created_at, item.id), '[]'::jsonb)
    FROM (
      SELECT message.created_at, message.id, private.group_message_json(message, v_user) AS entry
      FROM public.group_messages AS message
      WHERE message.group_id = p_group_id
      ORDER BY message.created_at DESC, message.id DESC
      LIMIT 200
    ) AS item
  );
END;
$function$;

-- The chat of every Group the caller is active in, the latest first: the
-- last message (if any) and whether something new came since they looked.
CREATE FUNCTION public.list_group_chats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH me AS (SELECT private.current_domain_user_id() AS id)
  SELECT coalesce(pg_catalog.jsonb_agg(item.entry ORDER BY item.sort_at DESC), '[]'::jsonb)
  FROM (
    SELECT coalesce(last.created_at, member.joined_at) AS sort_at,
      pg_catalog.jsonb_build_object(
        'group_id', membership.group_id,
        'group_name', details.name,
        'icon_path', details.icon_path,
        'last_body', last.body,
        'last_at', last.created_at,
        'last_sender_name', sender.display_name,
        'last_from_me', last.sender_id = me.id,
        'last_has_post', last.post_id IS NOT NULL,
        'unread', EXISTS (
          SELECT 1 FROM public.group_messages AS message
          LEFT JOIN public.group_chat_reads AS seen
            ON seen.group_id = message.group_id AND seen.user_id = me.id
          WHERE message.group_id = membership.group_id
            AND message.sender_id <> me.id
            AND (seen.read_at IS NULL OR message.created_at > seen.read_at)
        )
      ) AS entry
    FROM private.current_memberships AS membership
    CROSS JOIN me
    INNER JOIN public.group_details AS details ON details.group_id = membership.group_id
    INNER JOIN public.group_members AS member
      ON member.group_id = membership.group_id AND member.member_id = me.id
    LEFT JOIN LATERAL (
      SELECT message.body, message.created_at, message.sender_id, message.post_id
      FROM public.group_messages AS message
      WHERE message.group_id = membership.group_id
      ORDER BY message.created_at DESC, message.id DESC
      LIMIT 1
    ) AS last ON true
    LEFT JOIN public.group_members AS sender
      ON sender.group_id = membership.group_id AND sender.member_id = last.sender_id
    WHERE membership.user_id = me.id AND membership.is_active
  ) AS item;
$function$;

-- The caller has seen a Group's chat up to now; its notifications go with it.
CREATE FUNCTION public.mark_group_chat_read(p_group_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := private.current_domain_user_id();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM private.current_memberships
    WHERE user_id = v_user AND group_id = p_group_id AND is_active
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  INSERT INTO public.group_chat_reads (user_id, group_id, read_at)
  VALUES (v_user, p_group_id, pg_catalog.now())
  ON CONFLICT (user_id, group_id) DO UPDATE SET read_at = EXCLUDED.read_at;
  UPDATE public.notifications
  SET read_at = pg_catalog.now()
  WHERE recipient_id = v_user AND group_id = p_group_id AND kind = 'chat' AND read_at IS NULL;
END;
$function$;

-- Same as before, without chat messages: they have their own list.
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
      AND notification.kind NOT IN ('dm', 'chat')
      AND (notification.post_id IS NULL OR post.removed_at IS NULL)
    ORDER BY notification.created_at DESC
    LIMIT 50
  ) AS item;
$function$;

-- Same as before, with the sentence for a chat message. The message itself is
-- not put on the lock screen. A message about a photo that was taken back is
-- not pushed, like every other notification about it.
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
  v_author uuid;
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
  SELECT author_id INTO v_author FROM public.posts WHERE id = v_note.post_id;

  v_body := CASE v_note.kind
    WHEN 'post' THEN coalesce(v_actor, 'メンバー') || 'さんが写真を投稿しました'
    WHEN 'zine_created' THEN coalesce(v_actor, 'メンバー') || 'さんがZINE「' || coalesce(v_zine_title, 'ZINE') || '」を作りはじめました'
    WHEN 'zine_completed' THEN 'ZINE「' || coalesce(v_zine_title, 'ZINE') || '」が完成しました'
    WHEN 'member_joined' THEN coalesce(v_actor, 'メンバー') || 'さんがグループに参加しました'
    WHEN 'reaction' THEN coalesce(v_actor, 'メンバー') || 'さんがあなたの写真にリアクションしました'
    WHEN 'theme' THEN (CASE v_note.theme_slot WHEN 1 THEN '朝' WHEN 2 THEN '昼' ELSE '夜' END)
      || 'のテーマ「' || private.theme_title(v_note.theme_date, v_note.theme_slot) || '」がはじまりました'
    WHEN 'dm' THEN coalesce(v_actor, 'メンバー') || 'さんからメッセージが届きました'
    WHEN 'chat' THEN coalesce(v_actor, 'メンバー') || CASE
      WHEN v_author = v_note.recipient_id THEN 'さんがあなたの写真についてチャットに書きこみました'
      WHEN v_author IS NOT NULL THEN 'さんが写真についてチャットに書きこみました'
      ELSE 'さんがチャットに書きこみました' END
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

REVOKE EXECUTE ON FUNCTION private.group_message_json(public.group_messages, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION
  public.send_group_message(uuid, uuid, text, uuid),
  public.list_group_messages(uuid),
  public.list_group_chats(),
  public.mark_group_chat_read(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION
  public.send_group_message(uuid, uuid, text, uuid),
  public.list_group_messages(uuid),
  public.list_group_chats(),
  public.mark_group_chat_read(uuid)
  TO authenticated;

COMMIT;
