import assert from 'node:assert/strict';
import test from 'node:test';

import {
  guidePlatform,
  guideSteps,
  manifestOpeningAt,
  parseInviteInput,
  parseStoredInvites,
  rememberInvite,
  usedInvitesLimit,
} from '../src/group/homeScreenGuideLogic.ts';

const token = 'a'.repeat(64);
const other = 'b'.repeat(64);

test('the guide is for phones and tablets only', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36';
  const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36';
  assert.equal(guidePlatform(iphone, 5), 'ios');
  assert.equal(guidePlatform(ipad, 5), 'ios');
  assert.equal(guidePlatform(ipad, 0), undefined);
  assert.equal(guidePlatform(android, 5), 'android');
  assert.equal(guidePlatform(desktop, 0), undefined);
  assert.equal(guidePlatform(undefined, 0), undefined);
});

test('both platforms end with signing up from the Home Screen', () => {
  for (const platform of ['ios', 'android']) {
    const steps = guideSteps(platform);
    assert.equal(steps.length, 4);
    assert.match(steps.at(-1).text, /ホーム画面.*7bam.*メールアドレスで登録/);
    assert.equal(new Set(steps.map((step) => step.icon)).size, steps.length);
  }
  assert.match(guideSteps('ios')[0].text, /共有ボタン/);
  assert.match(guideSteps('android')[0].text, /︙/);
});

test('the Home Screen copy of the manifest opens at the invite', () => {
  const manifest = {
    name: '7bam',
    display: 'standalone',
    icons: [{ sizes: '1024x1024', src: 'icon.png' }],
    scope: '.',
    start_url: '.',
  };
  const next = manifestOpeningAt(
    manifest,
    'https://example.test/7bam-demo/manifest.json',
    `https://example.test/7bam-demo/?invite=${token}&openExternalBrowser=1#x`,
  );
  assert.equal(next.start_url, `https://example.test/7bam-demo/?invite=${token}`);
  assert.equal(next.scope, 'https://example.test/7bam-demo/');
  assert.equal(next.icons[0].src, 'https://example.test/7bam-demo/icon.png');
  assert.equal(next.icons[0].sizes, '1024x1024');
  assert.equal(next.display, 'standalone');
  assert.equal(manifest.start_url, '.');
  assert.equal(
    manifestOpeningAt(manifest, 'https://example.test/7bam-demo/manifest.json', 'https://example.test/7bam-demo/'),
    undefined,
  );
  assert.equal(manifestOpeningAt(manifest, 'not a url', `https://example.test/?invite=${token}`), undefined);
});

test('a pasted invite is the whole link or the token alone', () => {
  assert.equal(parseInviteInput(`https://example.test/7bam-demo/?invite=${token}`), token);
  assert.equal(parseInviteInput(`  https://example.test/?x=1&invite=${token}  `), token);
  assert.equal(parseInviteInput(token), token);
  assert.equal(parseInviteInput('https://example.test/?invite=short'), undefined);
  assert.equal(parseInviteInput('こんにちは'), undefined);
  assert.equal(parseInviteInput(''), undefined);
});

test('used invites are remembered newest first, without repeats, up to a limit', () => {
  assert.deepEqual(rememberInvite([], token), [token]);
  assert.deepEqual(rememberInvite([token, other], other), [other, token]);
  let stored = [];
  for (let index = 0; index < usedInvitesLimit + 5; index += 1) {
    stored = rememberInvite(stored, index.toString(16).padStart(64, '0'));
  }
  assert.equal(stored.length, usedInvitesLimit);
  assert.deepEqual(parseStoredInvites(JSON.stringify([token, 'bad', 3, other])), [token, other]);
  assert.deepEqual(parseStoredInvites('{'), []);
  assert.deepEqual(parseStoredInvites(null), []);
});
