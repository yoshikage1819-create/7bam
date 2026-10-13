import assert from 'node:assert/strict';
import test from 'node:test';

import {
  detectInAppBrowser,
  externalBrowserLink,
  withLineExternalParam,
} from '../src/group/inAppBrowser.ts';

const iosSafari =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const iosLine = `${iosSafari.replace(' Version/18.0', '')} Line/14.15.0`;
const androidChrome =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36';
const androidInstagram = `${androidChrome} Instagram 350.0.0.0 Android`;

test('ordinary browsers are not treated as in-app browsers', () => {
  assert.equal(detectInAppBrowser(iosSafari), undefined);
  assert.equal(detectInAppBrowser(androidChrome), undefined);
  assert.equal(detectInAppBrowser(undefined), undefined);
});

test('chat and social apps are recognised', () => {
  assert.equal(detectInAppBrowser(iosLine), 'line');
  assert.equal(detectInAppBrowser(androidInstagram), 'instagram');
  assert.equal(detectInAppBrowser(`${iosSafari} [FBAN/FBIOS;FBAV/480.0]`), 'facebook');
  assert.equal(detectInAppBrowser(`${androidChrome} MicroMessenger/8.0`), 'wechat');
});

test('the way out keeps the whole address, including the invite', () => {
  const href = 'https://example.github.io/7bam-demo/?invite=abc&openExternalBrowser=1';
  assert.equal(
    externalBrowserLink(href, iosLine),
    'x-safari-https://example.github.io/7bam-demo/?invite=abc&openExternalBrowser=1',
  );
  assert.equal(
    externalBrowserLink(href, androidInstagram),
    'intent://example.github.io/7bam-demo/?invite=abc&openExternalBrowser=1#Intent;scheme=https;package=com.android.chrome;end',
  );
  assert.equal(externalBrowserLink(href, 'Mozilla/5.0 (Windows NT 10.0)'), undefined);
  assert.equal(externalBrowserLink('http://insecure.example/', iosLine), undefined);
  assert.equal(externalBrowserLink('not a url', iosLine), undefined);
});

test('the LINE parameter is added once and other parameters stay', () => {
  assert.equal(
    withLineExternalParam('https://example.test/app/?invite=abc'),
    'https://example.test/app/?invite=abc&openExternalBrowser=1',
  );
  assert.equal(
    withLineExternalParam('https://example.test/app/?openExternalBrowser=1&invite=abc'),
    'https://example.test/app/?openExternalBrowser=1&invite=abc',
  );
  assert.equal(withLineExternalParam('javascript:alert(1)'), undefined);
});
