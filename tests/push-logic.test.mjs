import assert from 'node:assert/strict';
import test from 'node:test';

import {
  bytesToBase64Url,
  describePushSupport,
  urlBase64ToUint8Array,
} from '../src/group/pushLogic.ts';

// A published example VAPID key: 65 bytes (an uncompressed P-256 point).
const exampleKey =
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';

test('a real-looking 65-byte key survives a round trip', () => {
  const bytes = urlBase64ToUint8Array(exampleKey);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 0x04);
  assert.equal(bytesToBase64Url(bytes), exampleKey);
});

test('base64url is read with or without padding', () => {
  const cases = [
    ['', ''],
    ['Zg', 'f'],
    ['Zm8', 'fo'],
    ['Zm9v', 'foo'],
    ['Zm9vYg', 'foob'],
  ];
  for (const [encoded, text] of cases) {
    const expected = Array.from(text, (char) => char.charCodeAt(0));
    assert.deepEqual(Array.from(urlBase64ToUint8Array(encoded)), expected);
    const padded = encoded + '='.repeat((4 - (encoded.length % 4)) % 4);
    assert.deepEqual(Array.from(urlBase64ToUint8Array(padded)), expected);
    assert.equal(bytesToBase64Url(new Uint8Array(expected)), encoded);
  }
});

test('the url-safe alphabet replaces + and /', () => {
  const bytes = new Uint8Array([0xfb, 0xff, 0xfe]);
  assert.equal(bytesToBase64Url(bytes), '-__-');
  assert.deepEqual(Array.from(urlBase64ToUint8Array('-__-')), [0xfb, 0xff, 0xfe]);
});

test('an ArrayBuffer is accepted and missing input gives undefined', () => {
  const buffer = new Uint8Array([1, 2, 3, 4]).buffer;
  assert.equal(bytesToBase64Url(buffer), 'AQIDBA');
  assert.equal(bytesToBase64Url(null), undefined);
  assert.equal(bytesToBase64Url(undefined), undefined);
});

const full = {
  hasNotification: true,
  hasPushManager: true,
  hasServiceWorker: true,
  isIos: false,
  isStandalone: false,
  publicKey: exampleKey,
};

test('push is ready when the key and all three APIs exist', () => {
  assert.equal(describePushSupport(full), 'ready');
  assert.equal(describePushSupport({ ...full, isIos: true, isStandalone: true }), 'ready');
});

test('push is unavailable without a key, whatever the browser', () => {
  assert.equal(describePushSupport({ ...full, publicKey: undefined }), 'unavailable');
  assert.equal(describePushSupport({ ...full, publicKey: '' }), 'unavailable');
  assert.equal(
    describePushSupport({ ...full, isIos: true, publicKey: undefined }),
    'unavailable',
  );
});

test('push is unavailable when any API is missing outside iOS', () => {
  assert.equal(describePushSupport({ ...full, hasServiceWorker: false }), 'unavailable');
  assert.equal(describePushSupport({ ...full, hasPushManager: false }), 'unavailable');
  assert.equal(describePushSupport({ ...full, hasNotification: false }), 'unavailable');
  // A standalone iOS web app without the APIs really has no push.
  assert.equal(
    describePushSupport({ ...full, hasPushManager: false, isIos: true, isStandalone: true }),
    'unavailable',
  );
});

test('iOS outside the Home Screen needs the Home Screen first', () => {
  assert.equal(describePushSupport({ ...full, isIos: true }), 'needs-home-screen');
  assert.equal(
    describePushSupport({
      ...full,
      hasNotification: false,
      hasPushManager: false,
      hasServiceWorker: false,
      isIos: true,
    }),
    'needs-home-screen',
  );
});
