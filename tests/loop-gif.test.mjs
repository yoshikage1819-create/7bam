import assert from 'node:assert/strict';
import test from 'node:test';

import { boomerangOrder, encodeLoopGif, loopGifSettings } from '../src/group/loopGif.ts';
import { dataUriToJpegBytes, dataUriToPostImage, maxGifBytes } from '../src/group/groupApiMapping.ts';

const frame = (shade, width = 30, height = 40) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data[offset] = shade;
    data[offset + 1] = (offset / 4) % 255;
    data[offset + 2] = 255 - shade;
    data[offset + 3] = 255;
  }
  return { data, height, width };
};

test('a loop plays forward then back, so the end meets the start', () => {
  assert.deepEqual(boomerangOrder(4), [0, 1, 2, 3, 2, 1]);
  assert.deepEqual(boomerangOrder(1), [0]);
  assert.deepEqual(boomerangOrder(0), []);
  assert.equal(boomerangOrder(loopGifSettings.frameCount).length, loopGifSettings.frameCount * 2 - 2);
});

test('the frames become one looping GIF that a post accepts', () => {
  const uri = encodeLoopGif([frame(10), frame(120), frame(240)]);
  assert.match(uri, /^data:image\/gif;base64,/);
  const image = dataUriToPostImage(uri);
  assert.equal(image.contentType, 'image/gif');
  assert.equal(String.fromCharCode(...image.bytes.slice(0, 6)), 'GIF89a');
  // Loops forever (NETSCAPE2.0 block).
  assert.ok(String.fromCharCode(...image.bytes).includes('NETSCAPE2.0'));
  assert.equal(encodeLoopGif([]), undefined);
  assert.equal(encodeLoopGif([frame(1), frame(2, 10, 10)]), undefined);
});

test('a post takes a JPEG or a GIF; anything else, or a GIF too large, is refused', () => {
  const jpeg = `data:image/jpeg;base64,${btoa('\xff\xd8\xff\xe0abcd')}`;
  assert.equal(dataUriToPostImage(jpeg).contentType, 'image/jpeg');
  assert.ok(dataUriToJpegBytes(jpeg));
  assert.equal(dataUriToPostImage(`data:image/gif;base64,${btoa('notagif!')}`), undefined);
  assert.equal(dataUriToPostImage(`data:image/png;base64,${btoa('\x89PNG....')}`), undefined);
  const huge = `data:image/gif;base64,${btoa('GIF89a' + 'x'.repeat(maxGifBytes))}`;
  assert.equal(dataUriToPostImage(huge), undefined);
  // A GIF is never accepted where only a JPEG is (icons, avatars).
  assert.equal(dataUriToJpegBytes(encodeLoopGif([frame(5)])), undefined);
});

test('a full-size loop GIF of a busy picture stays under the post limit', () => {
  const { width, height, frameCount } = loopGifSettings;
  const frames = Array.from({ length: frameCount }, (_, index) => {
    const data = new Uint8ClampedArray(width * height * 4);
    let seed = index + 1;
    for (let offset = 0; offset < data.length; offset += 4) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      data[offset] = seed % 256;
      data[offset + 1] = (seed >> 8) % 256;
      data[offset + 2] = (seed >> 16) % 256;
      data[offset + 3] = 255;
    }
    return { data, height, width };
  });
  const uri = encodeLoopGif(frames);
  assert.ok(dataUriToPostImage(uri), `size ${uri.length}`);
});
