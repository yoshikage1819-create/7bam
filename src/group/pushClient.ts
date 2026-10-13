// Browser side of Web Push. Every function is safe to call anywhere (native
// builds, old browsers): "unsupported" is an answer, never an exception, and
// nothing here touches `window` or `navigator` at module load. Keys are never
// logged.
import type { GroupApi } from './groupApi';
import {
  bytesToBase64Url,
  describePushSupport,
  urlBase64ToUint8Array,
  type PushEnvironment,
} from './pushLogic';

export type PushStatus = 'unavailable' | 'needs-home-screen' | 'blocked' | 'off' | 'on';
export type EnablePushResult = 'on' | 'blocked' | 'unavailable' | 'failed';

// Expo inlines this at build time, so it must be written literally.
function publicKeyOf(): string | undefined {
  return process.env.EXPO_PUBLIC_7BAM_VAPID_PUBLIC_KEY || undefined;
}

// Safari adds `standalone` to navigator for Home Screen web apps.
type StandaloneNavigator = Navigator & { standalone?: boolean };

export function readPushEnvironment(): PushEnvironment {
  const hasNavigator = typeof navigator !== 'undefined';
  const hasWindow = typeof window !== 'undefined';
  const agent = hasNavigator ? navigator.userAgent : '';
  const isStandalone =
    (hasWindow &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    (hasNavigator && (navigator as StandaloneNavigator).standalone === true);
  const isIos =
    /iPhone|iPad|iPod/.test(agent) ||
    (hasNavigator && /Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  return {
    hasNotification: typeof Notification !== 'undefined',
    hasPushManager: hasWindow && 'PushManager' in window,
    hasServiceWorker: hasNavigator && 'serviceWorker' in navigator,
    isIos,
    isStandalone,
    publicKey: publicKeyOf(),
  };
}

async function currentSubscription(): Promise<PushSubscription | undefined> {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    return (await registration?.pushManager.getSubscription()) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function getPushStatus(): Promise<PushStatus> {
  try {
    const support = describePushSupport(readPushEnvironment());
    if (support !== 'ready') return support;
    if (Notification.permission === 'denied') return 'blocked';
    return (await currentSubscription()) ? 'on' : 'off';
  } catch {
    return 'unavailable';
  }
}

// The browser talks to its push service here, which can be slow or hang
// when offline; the screen must not wait forever.
const SUBSCRIBE_TIMEOUT_MS = 40000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

// Call this directly from a tap: browsers only show the permission prompt in
// response to a user gesture.
export async function enablePush(api: GroupApi): Promise<EnablePushResult> {
  const environment = readPushEnvironment();
  const publicKey = environment.publicKey;
  if (describePushSupport(environment) !== 'ready' || !publicKey) return 'unavailable';
  let subscription: PushSubscription | undefined;
  try {
    // Ask first: iPhone only shows the prompt while the tap is still fresh,
    // so nothing slow may run before it.
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'failed';
    // A relative URL keeps the worker inside the app's subfolder.
    await navigator.serviceWorker.register('sw.js');
    const registration = await navigator.serviceWorker.ready;
    subscription =
      (await registration.pushManager.getSubscription()) ??
      (await withTimeout(
        registration.pushManager.subscribe({
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
          userVisibleOnly: true,
        }),
        SUBSCRIBE_TIMEOUT_MS,
      ));
    const p256dh = bytesToBase64Url(subscription.getKey('p256dh'));
    const auth = bytesToBase64Url(subscription.getKey('auth'));
    if (!p256dh || !auth) throw new Error('subscription has no keys');
    await api.savePushSubscription({ auth, endpoint: subscription.endpoint, p256dh });
    return 'on';
  } catch {
    // Without a saved copy on the Server the subscription is of no use.
    try {
      await subscription?.unsubscribe();
    } catch {
      // Nothing more to undo.
    }
    return 'failed';
  }
}

export async function disablePush(api: GroupApi): Promise<'off' | 'failed'> {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return 'off';
    try {
      await api.removePushSubscription(subscription.endpoint);
    } catch {
      // Still stop receiving on this browser; the Server drops dead endpoints.
    }
    await subscription.unsubscribe();
    return 'off';
  } catch {
    return 'failed';
  }
}

// Saves an existing subscription again, so the Server knows this browser
// after signing in on one that was subscribed earlier.
export async function syncPushSubscription(api: GroupApi): Promise<void> {
  try {
    if (describePushSupport(readPushEnvironment()) !== 'ready') return;
    if (Notification.permission !== 'granted') return;
    const subscription = await currentSubscription();
    if (!subscription) return;
    const p256dh = bytesToBase64Url(subscription.getKey('p256dh'));
    const auth = bytesToBase64Url(subscription.getKey('auth'));
    if (!p256dh || !auth) return;
    await api.savePushSubscription({ auth, endpoint: subscription.endpoint, p256dh });
  } catch {
    // Silent: this is only a courtesy.
  }
}
