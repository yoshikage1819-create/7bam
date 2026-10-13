// Pure helpers for Web Push. No browser objects are used here, so the tests
// can run under Node.

// Browsers hand out and expect keys as base64url without padding.
export function urlBase64ToUint8Array(value: string): Uint8Array {
  const standard = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function bytesToBase64Url(
  bytes: ArrayBuffer | Uint8Array | null | undefined,
): string | undefined {
  if (!bytes) return undefined;
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let index = 0; index < view.length; index += 1) {
    binary += String.fromCharCode(view[index]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export type PushEnvironment = {
  hasNotification: boolean;
  hasPushManager: boolean;
  hasServiceWorker: boolean;
  isIos: boolean;
  isStandalone: boolean;
  publicKey: string | undefined;
};

export type PushSupport = 'unavailable' | 'needs-home-screen' | 'ready';

export function describePushSupport(env: PushEnvironment): PushSupport {
  if (!env.publicKey) return 'unavailable';
  // iPhone only offers push to a web app added to the Home Screen. Before
  // that the APIs are simply absent, so their absence is not "unsupported".
  if (env.isIos && !env.isStandalone) return 'needs-home-screen';
  const hasAllApis = env.hasServiceWorker && env.hasPushManager && env.hasNotification;
  return hasAllApis ? 'ready' : 'unavailable';
}
