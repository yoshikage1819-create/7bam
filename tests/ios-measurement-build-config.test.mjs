import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readJson = async (path) =>
  JSON.parse(
    await readFile(new URL(`../${path}`, import.meta.url), 'utf8'),
  );

const assertRecord = (value, label) => {
  assert.ok(
    value !== null && typeof value === 'object' && !Array.isArray(value),
    `${label} must be a JSON object`,
  );
};

const findForbiddenFieldPaths = (value, path = '$') => {
  if (value === null || typeof value !== 'object') {
    return [];
  }

  return Object.entries(value).flatMap(([key, child]) => {
    const childPath = `${path}.${key}`;
    const currentMatch = /project|owner|team|credential/i.test(key)
      ? [childPath]
      : [];

    return [...currentMatch, ...findForbiddenFieldPaths(child, childPath)];
  });
};

test('iOS device measurement build configuration is minimal and fail-closed', async () => {
  const [appJson, easJson] = await Promise.all([
    readJson('app.json'),
    readJson('eas.json'),
  ]);

  assertRecord(appJson, 'app.json');
  assertRecord(appJson.expo, 'app.json expo');
  assertRecord(appJson.expo.ios, 'app.json expo.ios');
  assert.equal(
    appJson.expo.ios.bundleIdentifier,
    'com.kodaisaito.zine',
  );

  assertRecord(easJson, 'eas.json');
  assert.deepEqual(
    Object.keys(easJson),
    ['build'],
    'eas.json must contain only the build section',
  );
  assert.equal(
    Object.hasOwn(easJson, 'submit'),
    false,
    'eas.json must not contain a submit section',
  );

  assertRecord(easJson.build, 'eas.json build');
  assert.deepEqual(
    Object.keys(easJson.build),
    ['m4-device-measurement'],
    'm4-device-measurement must be the only build profile',
  );

  const profile = easJson.build['m4-device-measurement'];
  assertRecord(profile, 'm4-device-measurement profile');
  assert.deepEqual(
    Object.keys(profile).sort(),
    ['distribution', 'ios'],
    'the measurement profile must not contain unexpected fields',
  );
  assert.equal(profile.distribution, 'internal');
  assert.equal(
    Object.hasOwn(profile, 'developmentClient'),
    false,
    'developmentClient must be absent',
  );

  assertRecord(profile.ios, 'm4-device-measurement ios');
  assert.deepEqual(
    Object.keys(profile.ios),
    ['simulator'],
    'the iOS profile must contain only simulator',
  );
  assert.equal(profile.ios.simulator, false);

  assert.deepEqual(
    findForbiddenFieldPaths({ appJson, easJson }),
    [],
    'project, owner, team, and credential fields must be absent',
  );
});
