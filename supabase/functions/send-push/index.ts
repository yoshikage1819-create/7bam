// Delivers one notification as a Web Push to the recipient's browsers.
//
// The database calls this with the id of a notification row (see
// private.request_push). The function is public on purpose: the only thing a
// caller can do is ask for an existing notification to be delivered, and
// claim_push_delivery hands each one out exactly once.
//
// Secrets (set with `supabase secrets set`): VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY, VAPID_SUBJECT. SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Delivery = {
  body: string;
  subscriptions: { auth: string; endpoint: string; p256dh: string }[];
  tag: string;
  title: string;
  url: string;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    status,
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json(405, { error: 'method' });

  let notificationId: unknown;
  try {
    notificationId = (await request.json())?.notification_id;
  } catch {
    return json(400, { error: 'body' });
  }
  if (typeof notificationId !== 'string' || !uuidPattern.test(notificationId)) {
    return json(400, { error: 'notification_id' });
  }

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!publicKey || !privateKey || !subject || !url || !serviceKey) {
    return json(500, { error: 'not configured' });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const claimed = await admin.rpc('claim_push_delivery', { p_notification_id: notificationId });
  if (claimed.error) return json(500, { error: 'claim' });
  const delivery = claimed.data as Delivery | null;
  if (!delivery || delivery.subscriptions.length === 0) return json(200, { sent: 0 });

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const payload = JSON.stringify({
    body: delivery.body,
    tag: delivery.tag,
    title: delivery.title,
    url: delivery.url,
  });

  let sent = 0;
  await Promise.all(
    delivery.subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { auth: subscription.auth, p256dh: subscription.p256dh },
          },
          payload,
          { TTL: 3600 },
        );
        sent += 1;
      } catch (error) {
        // 404 / 410: the browser dropped this subscription; forget it.
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await admin.rpc('report_push_gone', { p_endpoint: subscription.endpoint });
        }
      }
    }),
  );
  return json(200, { sent });
});
