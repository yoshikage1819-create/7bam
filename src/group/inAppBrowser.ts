// Links opened inside a chat or social app run in that app's own browser,
// which cannot add the page to the Home Screen and often loses the sign-in.
// These helpers recognise such a browser and build a link that leaves it.
// Pure functions: the caller passes the user agent and the address.

export type InAppBrowser = 'line' | 'instagram' | 'facebook' | 'twitter' | 'wechat' | 'tiktok';

const signatures: readonly (readonly [InAppBrowser, RegExp])[] = [
  ['line', /\bLine\//i],
  ['instagram', /\bInstagram\b/i],
  ['facebook', /\bFBAN\b|\bFBAV\b|\bFB_IAB\b/i],
  ['twitter', /\bTwitter\b/i],
  ['wechat', /\bMicroMessenger\b/i],
  ['tiktok', /\bBytedance\b|\bTikTok\b|musical_ly/i],
];

export function detectInAppBrowser(userAgent: string | undefined): InAppBrowser | undefined {
  if (typeof userAgent !== 'string') return undefined;
  return signatures.find(([, pattern]) => pattern.test(userAgent))?.[0];
}

export function isIosUserAgent(userAgent: string | undefined) {
  return typeof userAgent === 'string' && /iPhone|iPad|iPod/.test(userAgent);
}

export function isAndroidUserAgent(userAgent: string | undefined) {
  return typeof userAgent === 'string' && /Android/.test(userAgent);
}

// LINE opens a link in the phone's own browser when it carries this
// parameter, both from a chat and from inside its in-app browser.
export const lineExternalParam = 'openExternalBrowser';

export function withLineExternalParam(href: string): string | undefined {
  try {
    const url = new URL(href);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    url.searchParams.set(lineExternalParam, '1');
    return url.href;
  } catch {
    return undefined;
  }
}

// A link that asks the phone to open the same page in Safari (iPhone) or
// Chrome (Android). undefined when there is no such link for this device.
export function externalBrowserLink(
  href: string,
  userAgent: string | undefined,
): string | undefined {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:') return undefined;
  const rest = `${url.host}${url.pathname}${url.search}${url.hash}`;
  if (isIosUserAgent(userAgent)) return `x-safari-https://${rest}`;
  if (isAndroidUserAgent(userAgent)) {
    return `intent://${rest}#Intent;scheme=https;package=com.android.chrome;end`;
  }
  return undefined;
}
