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
  assert.match(appSource, /useState<TodayThemeStatus>/);
  assert.match(appSource, /useState<TodayTimezoneStatus>/);
  assert.match(screenSource, /todayPrePostMock/);
  assert.match(screenSource, /todayThemeMock/);
  assert.match(screenSource, /todayTimezoneMock/);
  assert.match(screenSource, /prototypeTokens/);
  assert.match(screenSource, /today-camera-action/);
  assert.match(mockSource, /themeTitle/);
  assert.match(tokenSource, /do not confirm a brand accent/);
});

test('Today theme exposes loading, ready, and error states', async () => {
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const themeStateSource = screenSource.slice(
    screenSource.indexOf('function ThemeState'),
    screenSource.indexOf('function TimezoneCheckingState'),
  );

  assert.match(mockSource, /'loading' \| 'ready' \| 'error'/);
  assert.match(themeStateSource, /status === 'loading'/);
  assert.match(themeStateSource, /status === 'ready'/);
  assert.match(themeStateSource, /status === 'error'/);
  assert.match(screenSource, /accessibilityRole="progressbar"/);
  assert.match(screenSource, /accessibilityRole="alert"/);
  assert.match(screenSource, /accessibilityLiveRegion="polite"/);
  assert.match(mockSource, /保存済みの投稿には影響ありません/);
});

test('Today error retry is an accessible button connected to local state', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const themeErrorSource = screenSource.slice(
    screenSource.indexOf('function ThemeErrorState'),
    screenSource.indexOf('const { color, radius, space, type }'),
  );

  assert.match(appSource, /setThemeStatus\('loading'\)/);
  assert.match(appSource, /setThemeStatus\('ready'\)/);
  assert.match(appSource, /onThemeRetry={handleThemeRetry}/);
  assert.ok(
    (appSource.match(/clearTimeout\(themeRetryTimeout\.current\)/g) ?? [])
      .length >= 2,
  );
  assert.match(themeErrorSource, /testID="today-theme-retry"/);
  assert.match(
    themeErrorSource,
    /accessibilityHint={error\.retryAccessibilityHint}[\s\S]*accessibilityLabel={error\.retryAccessibilityLabel}[\s\S]*accessibilityRole="button"[\s\S]*onPress={onRetry}/,
  );
  assert.match(screenSource, /minHeight: 56/);
  assert.match(mockSource, /retryAccessibilityLabel: '今日のテーマを再読み込みする'/);
});

test('Today timezone gate exposes checking, valid, and fail-closed error states', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const gateSource = screenSource.slice(
    screenSource.indexOf('export function TodayPrePostScreen'),
    screenSource.indexOf('function ThemeState'),
  );

  assert.match(mockSource, /'checking' \| 'valid' \| 'error'/);
  assert.match(gateSource, /timezoneStatus === 'checking'/);
  assert.match(gateSource, /timezoneStatus === 'error'/);
  assert.match(
    gateSource,
    /timezoneStatus === 'valid' \? \(\s*<ThemeState[\s\S]*status={themeStatus}/,
  );
  assert.match(gateSource, /hasValidTimezone \? `・\$\{todayPrePostMock\.dayLabel\}`/);
  assert.doesNotMatch(gateSource, /today-camera-action|deadlineLabel/);
  assert.doesNotMatch(
    `${appSource}\n${screenSource}\n${mockSource}`,
    /new Date|Date\.now|Intl\.DateTimeFormat/,
  );
});

test('Today timezone retry is accessible and clears local mock timers', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const timezoneErrorSource = screenSource.slice(
    screenSource.indexOf('function TimezoneErrorState'),
    screenSource.indexOf('function ThemeLoadingState'),
  );

  assert.match(appSource, /onTimezoneRetry={handleTimezoneRetry}/);
  assert.match(appSource, /setTimezoneStatus\('checking'\)/);
  assert.match(appSource, /setTimezoneStatus\('valid'\)/);
  assert.ok(
    (
      appSource.match(/clearTimeout\(timezoneRetryTimeout\.current\)/g) ?? []
    ).length >= 2,
  );
  assert.match(
    appSource,
    /useEffect\([\s\S]*clearTimeout\(themeRetryTimeout\.current\)[\s\S]*clearTimeout\(timezoneRetryTimeout\.current\)/,
  );
  assert.match(screenSource, /testID="today-timezone-checking"/);
  assert.match(timezoneErrorSource, /testID="today-timezone-error"/);
  assert.match(timezoneErrorSource, /testID="today-timezone-retry"/);
  assert.match(
    timezoneErrorSource,
    /accessibilityHint={error\.retryAccessibilityHint}[\s\S]*accessibilityLabel={error\.retryAccessibilityLabel}[\s\S]*accessibilityRole="button"[\s\S]*onPress={onRetry}/,
  );
  assert.match(mockSource, /安全のため、今日のThemeと投稿は利用できません/);
});

test('README keeps Today mock completion and server timezone boundaries explicit', async () => {
  const readmeSource = await readFile('README.md', 'utf8');

  assert.match(readmeSource, /Theme loading \/ error \/ retry/);
  assert.match(
    readmeSource,
    /Group timezone checking \/ fail-closed error \/ retryをlocal mockで実装済み/,
  );
  assert.match(readmeSource, /実ServerによるGroup timezone/);
  assert.match(readmeSource, /`TST-009` \/ `TST-042`/);
  assert.match(readmeSource, /`SCR-TOD-001`、M1全体を完了扱いにしない/);
  assert.match(readmeSource, /Camera permission denied/);
  assert.match(readmeSource, /固定Noise/);
  assert.match(readmeSource, /VoiceOver/);
});
