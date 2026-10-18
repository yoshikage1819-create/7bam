-- A notification when the Theme changes (2026-10-18, Product Owner request).
--
-- Three times a Group day (morning 0:00, daytime 11:00, evening 17:00 in the
-- Group's timezone) every active Member is told which Theme has begun. A
-- person in several Groups is told once per change, in the Group they joined
-- first. The sentence names the slot and the Theme, nothing about who posted.
--
-- pg_cron checks every minute. A change is announced only during its first 30
-- minutes, so a late or missed run never announces an old Theme. Where pg_cron
-- does not exist nothing is scheduled.
BEGIN;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('post', 'zine_created', 'zine_completed', 'member_joined', 'reaction', 'theme'));

ALTER TABLE public.notifications
  ADD COLUMN theme_date date,
  ADD COLUMN theme_slot smallint CHECK (theme_slot BETWEEN 1 AND 3);
ALTER TABLE public.notifications ADD CONSTRAINT notifications_theme_fields
  CHECK ((kind = 'theme') = (theme_date IS NOT NULL AND theme_slot IS NOT NULL));

CREATE UNIQUE INDEX notifications_one_per_theme
  ON public.notifications (recipient_id, theme_date, theme_slot)
  WHERE kind = 'theme';

-- The Theme's title. Must match themeForSlot in src/group/groupThemes.ts and
-- demoThemes in src/demo/demoState.ts (tests/theme-notifications.test.mjs).
CREATE FUNCTION private.theme_title(p_date date, p_slot smallint)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT (CASE p_slot
    WHEN 1 THEN ARRAY[
      '影のかたち', '窓のむこう', 'まるいもの', '手のとどくところ', '足もと',
      'あおいろ', 'ひかりのあたる場所', 'すきま', 'たべるまえ', '帰りみち',
      'ならんでいるもの', 'しずかなところ', '文字のある風景', 'うえを見る'
    ]
    WHEN 2 THEN ARRAY[
      'おひるのいろ', 'ひなた', 'たべもの', 'ちいさな発見', 'まっすぐな線',
      'みどり', 'つくえの上', 'そらの様子', '手もと', 'かたちの似たもの',
      'あるいた道', 'さんかく', 'ガラスごし', 'にぎやかなところ'
    ]
    ELSE ARRAY[
      'あかり', '今日のおわり', 'ばんごはん', 'くらいところ', 'かえってきた場所',
      'よるの色', 'ねるまえ', 'うつりこみ', '今日つかったもの', 'しまうまえ',
      'ひかりと影', 'あたたかいもの', 'そとの音', 'あしたの準備'
    ]
  END)[((p_date - DATE '1970-01-01') % 14 + 14) % 14 + 1];
$function$;

-- Writes the notifications for every slot that began less than 30 minutes ago
-- and returns how many. Safe to run again: one per person and slot.
CREATE FUNCTION private.announce_theme_slots(p_now timestamptz DEFAULT pg_catalog.now())
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO public.notifications (recipient_id, group_id, kind, theme_date, theme_slot)
  SELECT DISTINCT ON (candidate.user_id, candidate.local_date, candidate.slot)
    candidate.user_id, candidate.group_id, 'theme', candidate.local_date, candidate.slot
  FROM (
    SELECT membership.user_id, membership.group_id, member.joined_at,
      local_time.at AS local_at,
      local_time.at::date AS local_date,
      private.theme_slot_at(local_time.at) AS slot
    FROM private.current_memberships AS membership
    INNER JOIN public.group_details AS details ON details.group_id = membership.group_id
    INNER JOIN public.group_members AS member
      ON member.group_id = membership.group_id AND member.member_id = membership.user_id
    CROSS JOIN LATERAL (SELECT p_now AT TIME ZONE details.timezone AS at) AS local_time
    WHERE membership.is_active
  ) AS candidate
  WHERE candidate.local_at - (
    candidate.local_date + pg_catalog.make_interval(
      hours => CASE candidate.slot WHEN 1 THEN 0 WHEN 2 THEN 11 ELSE 17 END)
  ) < INTERVAL '30 minutes'
  ORDER BY candidate.user_id, candidate.local_date, candidate.slot,
    candidate.joined_at, candidate.group_id
  ON CONFLICT (recipient_id, theme_date, theme_slot) WHERE kind = 'theme' DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;

REVOKE EXECUTE ON FUNCTION
  private.theme_title(date, smallint),
  private.announce_theme_slots(timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;

-- Same as before, with the Theme fields.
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
      AND (notification.post_id IS NULL OR post.removed_at IS NULL)
    ORDER BY notification.created_at DESC
    LIMIT 50
  ) AS item;
$function$;

-- Same as before, with the sentence for a Theme. A Theme push is not about one
-- Group, so its title is the app's name.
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
    'title', CASE WHEN v_note.kind = 'theme' THEN '7bam' ELSE coalesce(v_group_name, '7bam') END,
    'body', v_body,
    'url', '.',
    'tag', v_note.id,
    'subscriptions', v_subscriptions
  );
END;
$function$;

-- Every minute. cron.schedule replaces a job of the same name.
DO $block$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
    EXECUTE $command$
      SELECT cron.schedule(
        'announce-theme-slots',
        '* * * * *',
        'SELECT private.announce_theme_slots()'
      )
    $command$;
  END IF;
END;
$block$;

COMMIT;
