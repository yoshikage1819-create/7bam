// The first-visit guide: add the page to the Home Screen, then sign up there.
// Pure functions; the caller reads the browser.
import { parseInviteToken } from './groupLogic.ts';

export type GuidePlatform = 'ios' | 'android';

// A phone or tablet that can add a page to its Home Screen. undefined on a
// computer, where the guide is not shown.
export function guidePlatform(
  userAgent: string | undefined,
  maxTouchPoints: number | undefined,
): GuidePlatform | undefined {
  if (typeof userAgent !== 'string') return undefined;
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'ios';
  // iPadOS reports itself as a Mac with a touch screen.
  if (/Macintosh/.test(userAgent) && (maxTouchPoints ?? 0) > 1) return 'ios';
  if (/Android/.test(userAgent)) return 'android';
  return undefined;
}

export type GuideStep = { icon: 'share' | 'dots' | 'dotsVertical' | 'squarePlus' | 'check' | 'sparkle'; text: string };

export function guideSteps(platform: GuidePlatform): readonly GuideStep[] {
  if (platform === 'ios') {
    return [
      {
        icon: 'share',
        text: '画面の下にある共有ボタンをタップします。見つからないときは「…」をタップすると出てきます。',
      },
      {
        icon: 'squarePlus',
        text: '「ホーム画面に追加」をタップします。出ていないときは、下にスクロールしてください。',
      },
      { icon: 'check', text: '右上の「追加」をタップします。' },
      { icon: 'sparkle', text: 'ホーム画面にできた「7bam」をひらいて、メールアドレスで登録します。' },
    ];
  }
  return [
    { icon: 'dotsVertical', text: '右上の「︙」をタップします。' },
    {
      icon: 'squarePlus',
      text: '「ホーム画面に追加」か「アプリをインストール」をタップします。',
    },
    { icon: 'check', text: '「追加」か「インストール」をタップします。' },
    { icon: 'sparkle', text: 'ホーム画面にできた「7bam」をひらいて、メールアドレスで登録します。' },
  ];
}

type ManifestIcon = { src: string; [key: string]: unknown };
export type WebManifest = {
  icons?: readonly ManifestIcon[];
  scope?: string;
  start_url?: string;
  [key: string]: unknown;
};

// The same manifest, opening at `href` (an invite link) from the Home Screen.
// Every address is made absolute, because the copy is not served from the
// page's folder. undefined when `href` carries no invite.
export function manifestOpeningAt(
  manifest: WebManifest,
  manifestUrl: string,
  href: string,
): WebManifest | undefined {
  let page: URL;
  let base: URL;
  try {
    page = new URL(href);
    base = new URL(manifestUrl);
  } catch {
    return undefined;
  }
  const token = parseInviteToken(page.search);
  if (!token) return undefined;
  const start = new URL(page.pathname, page.origin);
  start.searchParams.set('invite', token);
  const absolute = (value: string | undefined, fallback: string) => {
    try {
      return new URL(value ?? fallback, base).href;
    } catch {
      return new URL(fallback, base).href;
    }
  };
  return {
    ...manifest,
    icons: (manifest.icons ?? []).map((icon) => ({ ...icon, src: absolute(icon.src, icon.src) })),
    scope: absolute(manifest.scope, '.'),
    start_url: start.href,
  };
}

// An invite typed or pasted by hand: the whole link, or the token alone.
export function parseInviteInput(text: string): string | undefined {
  if (typeof text !== 'string') return undefined;
  const trimmed = text.trim();
  const bare = parseInviteToken(`invite=${trimmed}`);
  if (bare) return bare;
  try {
    return parseInviteToken(new URL(trimmed).search);
  } catch {
    return undefined;
  }
}

// Invites already used or set aside here, newest first. A Home Screen app
// that opens at an invite link would otherwise offer the same invite again
// on every launch.
export const usedInvitesLimit = 20;

export function rememberInvite(stored: readonly string[], token: string): string[] {
  return [token, ...stored.filter((value) => value !== token)].slice(0, usedInvitesLimit);
}

export function parseStoredInvites(raw: string | null | undefined): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((item): item is string => parseInviteToken(`invite=${String(item)}`) === item)
      : [];
  } catch {
    return [];
  }
}
