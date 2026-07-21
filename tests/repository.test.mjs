import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

test('Expo entry point and validation scripts are configured', async () => {
  const packageJson = await readJson('package.json');

  assert.equal(packageJson.main, 'index.ts');
  assert.equal(packageJson.scripts.lint, 'eslint .');
  assert.equal(packageJson.scripts.typecheck, 'tsc --noEmit');
  assert.equal(packageJson.scripts.test, 'node --test');
});

test('M1 shell has no Router or external data service dependency', async () => {
  const packageJson = await readJson('package.json');
  const dependencies = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  assert.equal(dependencies['expo-router'], undefined);
  assert.equal(dependencies['@supabase/supabase-js'], undefined);
});

test('Expo app identity is local 7bam without service configuration', async () => {
  const appJson = await readJson('app.json');

  assert.equal(appJson.expo.name, '7bam');
  assert.equal(appJson.expo.slug, '7bam');
  assert.equal(appJson.expo.extra, undefined);
});

test('Today pre-post screen uses local mock data and replaceable tokens', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const tokenSource = await readFile('src/theme/tokens.ts', 'utf8');

  assert.match(appSource, /TodayPrePostScreen/);
  assert.match(screenSource, /todayPrePostMock/);
  assert.match(screenSource, /prototypeTokens/);
  assert.match(screenSource, /today-camera-action/);
  assert.match(mockSource, /themeTitle/);
  assert.match(tokenSource, /do not confirm a brand accent/);
});
