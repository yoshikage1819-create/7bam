import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cameraStartTimeoutMs,
  cameraUnavailableLines,
  classifyCameraError,
  coverCropRect,
  fitFrameWidth,
  otherFacing,
  outputSize,
  planZoom,
  zoomCropRect,
} from '../src/group/cameraLogic.ts';

test('coverCropRect cuts the sides of a landscape video to 3:4', () => {
  assert.deepEqual(coverCropRect(640, 480), { height: 480, width: 360, x: 140, y: 0 });
  assert.deepEqual(coverCropRect(1920, 1080), { height: 1080, width: 810, x: 555, y: 0 });
});

test('coverCropRect cuts the top and bottom of a taller video', () => {
  assert.deepEqual(coverCropRect(1080, 1920), { height: 1440, width: 1080, x: 0, y: 240 });
  assert.deepEqual(coverCropRect(300, 600), { height: 400, width: 300, x: 0, y: 100 });
});

test('coverCropRect keeps a 3:4 video whole and rejects empty sizes', () => {
  assert.deepEqual(coverCropRect(960, 1280), { height: 1280, width: 960, x: 0, y: 0 });
  assert.equal(coverCropRect(0, 480), undefined);
  assert.equal(coverCropRect(640, 0), undefined);
  assert.equal(coverCropRect(Number.NaN, 480), undefined);
  assert.equal(coverCropRect(640, 480, 0, 4), undefined);
});

test('coverCropRect always stays inside the source and is about 3:4', () => {
  for (const [w, h] of [[641, 481], [1279, 719], [333, 777], [4032, 3024], [2, 3000]]) {
    const rect = coverCropRect(w, h);
    assert.ok(rect.x >= 0 && rect.y >= 0);
    assert.ok(rect.x + rect.width <= w);
    assert.ok(rect.y + rect.height <= h);
    assert.ok(Math.abs(rect.width / rect.height - 0.75) < 0.5 / Math.min(rect.width, rect.height) + 0.01);
  }
});

test('outputSize caps the long edge at 1280 and never scales up', () => {
  assert.deepEqual(outputSize(1080, 1440), { height: 1280, width: 960 });
  assert.deepEqual(outputSize(360, 480), { height: 480, width: 360 });
  assert.deepEqual(outputSize(1280, 1280), { height: 1280, width: 1280 });
  assert.deepEqual(outputSize(3000, 4000), { height: 1280, width: 960 });
  assert.deepEqual(outputSize(1, 5000, 100), { height: 100, width: 1 });
});

test('classifyCameraError sorts getUserMedia failures by name', () => {
  assert.equal(classifyCameraError('NotAllowedError'), 'denied');
  assert.equal(classifyCameraError('SecurityError'), 'denied');
  assert.equal(classifyCameraError('NotFoundError'), 'no-camera');
  assert.equal(classifyCameraError('OverconstrainedError'), 'no-camera');
  assert.equal(classifyCameraError('NotReadableError'), 'failed');
  assert.equal(classifyCameraError('AbortError'), 'failed');
  assert.equal(classifyCameraError({ name: 'NotAllowedError' }), 'denied');
  assert.equal(classifyCameraError(new Error('x')), 'failed');
  assert.equal(classifyCameraError(undefined), 'failed');
  assert.equal(classifyCameraError(null), 'failed');
});

test('cameraUnavailableLines asks for the permission only when it was denied', () => {
  assert.deepEqual(cameraUnavailableLines('failed'), ['カメラを使えません。写真をえらんで投稿できます。']);
  assert.deepEqual(cameraUnavailableLines('no-camera'), ['カメラを使えません。写真をえらんで投稿できます。']);
  assert.equal(cameraUnavailableLines('denied').length, 2);
  assert.match(cameraUnavailableLines('denied')[1], /許可/);
});

test('otherFacing toggles and the start timeout is eight seconds', () => {
  assert.equal(otherFacing('environment'), 'user');
  assert.equal(otherFacing('user'), 'environment');
  assert.equal(cameraStartTimeoutMs, 8000);
});

test('fitFrameWidth fits width, height and the maximum', () => {
  // 360 wide: the sides leave 312; plenty of height.
  assert.equal(fitFrameWidth(360, 900, 150), 312);
  // A short page shrinks the frame (3:4): (580 - 170) * 0.75 = 307.5.
  assert.equal(fitFrameWidth(360, 580, 170), 307);
  // A wide screen is capped.
  assert.equal(fitFrameWidth(1200, 2000, 150), 420);
  // Never below the minimum.
  assert.equal(fitFrameWidth(360, 200, 170), 150);
  assert.equal(fitFrameWidth(Number.NaN, 600, 100), 150);
});

test('fitFrameWidth can use the whole width of the page', () => {
  assert.equal(fitFrameWidth(390, 760, 112, { maxWidth: 520, sideMargin: 0 }), 390);
  assert.equal(fitFrameWidth(360, 576, 112, { maxWidth: 520, sideMargin: 0 }), 348);
});

test('planZoom is digital only when the camera reports no zoom range', () => {
  assert.deepEqual(planZoom(1), { digital: 1 });
  assert.deepEqual(planZoom(2), { digital: 2 });
  assert.deepEqual(planZoom(3, { max: 1, min: 1 }), { digital: 3 });
  assert.deepEqual(planZoom(Number.NaN), { digital: 1 });
  assert.deepEqual(planZoom(0.5), { digital: 1 });
});

test('planZoom uses the camera first and makes up the rest', () => {
  assert.deepEqual(planZoom(2, { max: 10, min: 1 }), { digital: 1, hardware: 2 });
  assert.deepEqual(planZoom(3, { max: 2, min: 1 }), { digital: 1.5, hardware: 2 });
  // A camera that can go wider than normal still starts at its normal view.
  assert.deepEqual(planZoom(1, { max: 6, min: 0.5 }), { digital: 1, hardware: 1 });
  assert.deepEqual(planZoom(2, { max: 6, min: 0.5 }), { digital: 1, hardware: 2 });
  // A range that starts above 1 counts from its start.
  assert.deepEqual(planZoom(2, { max: 8, min: 2 }), { digital: 1, hardware: 4 });
});

test('zoomCropRect keeps the middle and the 3:4 shape', () => {
  const rect = { height: 1440, width: 1080, x: 420, y: 0 };
  assert.equal(zoomCropRect(rect, 1), rect);
  assert.deepEqual(zoomCropRect(rect, 2), { height: 720, width: 540, x: 690, y: 360 });
  assert.deepEqual(zoomCropRect(rect, 3), { height: 480, width: 360, x: 780, y: 480 });
  assert.equal(zoomCropRect(rect, Number.NaN), rect);
});
