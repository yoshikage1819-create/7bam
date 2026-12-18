import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readFile, readdir } from 'node:fs/promises';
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
  assert.equal(typeof packageJson.dependencies['@supabase/supabase-js'], 'string');
  assert.equal(dependencies['expo-camera'], undefined);
});

test('Supabase local scaffold stays dev-only and connection-free', async () => {
  const [packageJson, configSource, gitignoreSource] =
    await Promise.all([
      readJson('package.json'),
      readFile('supabase/config.toml', 'utf8'),
      readFile('.gitignore', 'utf8'),
    ]);

  assert.equal(packageJson.dependencies.supabase, undefined);
  assert.equal(packageJson.devDependencies.supabase, '2.111.0');
  assert.equal(
    typeof packageJson.dependencies['@supabase/supabase-js'],
    'string',
  );
  assert.equal(
    packageJson.devDependencies['@supabase/supabase-js'],
    undefined,
  );

  const scripts = Object.values(packageJson.scripts ?? {}).join('\n');
  assert.doesNotMatch(
    scripts,
    /\bnpm(?:\.cmd)?\s+(?:install|i)\s+(?:-g|--global)\b[^\r\n]*\bsupabase\b/i,
  );
  assert.doesNotMatch(
    scripts,
    /\bsupabase(?:\.cmd)?(?:\s+--)?\s+(?:login|link|db\s+push|functions\s+deploy|deploy)\b/i,
  );
  assert.doesNotMatch(
    scripts,
    /\bsupabase(?:\.cmd)?(?:\s+--)?\s+(?:db\s+reset|migration\s+(?:up|list|repair))\b[^\r\n]*--linked\b/i,
  );

  const activeConfig = configSource
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      return trimmed.length > 0 && !trimmed.startsWith('#');
    })
    .join('\n');
  assert.match(activeConfig, /^project_id = "7bam"$/m);
  assert.doesNotMatch(
    activeConfig,
    /^\s*(?:access_token|anon_key|service_role(?:_key)?|project_ref)\s*=/im,
  );
  assert.doesNotMatch(activeConfig, /0\.0\.0\.0|\[::\]/);

  const configuredHosts = [
    ...activeConfig.matchAll(
      /https?:\/\/(localhost|127\.0\.0\.1|\[[^\]]+\]|[^/:"'\s]+)(?::\d+)?/g,
    ),
  ].map((match) => match[1]);
  assert.ok(
    configuredHosts.every(
      (host) => host === 'localhost' || host === '127.0.0.1',
    ),
  );

  const sensitiveAssignments = [
    ...activeConfig.matchAll(
      /^\s*([A-Za-z0-9_]*(?:secret|token|password|key)[A-Za-z0-9_]*)\s*=\s*"([^"]*)"/gim,
    ),
  ];
  for (const [, key, value] of sensitiveAssignments) {
    assert.ok(
      value === '' || /^env\([A-Z0-9_]+\)$/.test(value),
      `${key} must be empty or reference an environment variable`,
    );
  }

  const supabaseEntries = await readdir('supabase', {
    recursive: true,
  });
  const sqlAllowlist = [
    'migrations/20260810000000_create_group_relation_foundation.sql',
    'migrations/20260827000000_create_group_membership_helper.sql',
    'migrations/20260828000000_create_group_identity_read_rls.sql',
    'migrations/20260907000000_create_group_post_foundation_rls.sql',
    'migrations/20261010000000_create_group_sharing_demo.sql',
    'migrations/20261011000000_add_member_avatar.sql',
    'migrations/20261011010000_add_post_removal_and_zine_rename.sql',
    'migrations/20261013000000_add_theme_slots_captions_notifications.sql',
    'migrations/20261014000000_add_push_notifications.sql',
    'migrations/20261015000000_add_group_icon_zine_pages_reactions_profiles.sql',
    'migrations/20261016000000_allow_page_design.sql',
    'migrations/20261017000000_add_leave_group.sql',
    'migrations/20261018000000_add_post_layers.sql',
    'migrations/20261019000000_add_theme_change_notifications.sql',
    'migrations/20261020000000_add_post_dms.sql',
    'migrations/20261021000000_group_chats.sql',
    'migrations/20261215000000_allow_loop_gif_posts.sql',
    'tests/group_identity_read_rls.test.sql',
    'tests/group_membership_helper.test.sql',
    'tests/group_post_foundation_rls.test.sql',
    'tests/group_relation_foundation.test.sql',
  ];
  assert.deepEqual(
    supabaseEntries
      .map((entry) => entry.replaceAll('\\', '/'))
      .filter((entry) => entry.endsWith('.sql'))
      .sort(),
    sqlAllowlist,
  );
  for (const path of ['supabase/schemas', 'supabase/seed.sql']) {
    await assert.rejects(access(path), { code: 'ENOENT' });
  }
  // The only Edge Function is the push sender (Product Owner request, 2026-10-14).
  assert.deepEqual(
    supabaseEntries
      .map((entry) => entry.replaceAll('\\', '/'))
      .filter((entry) => entry.startsWith('functions/') && entry.includes('.'))
      .sort(),
    ['functions/send-push/index.ts'],
  );

  const [migrationSource, structuralTestSource] = await Promise.all([
    readFile(
      'supabase/migrations/20260810000000_create_group_relation_foundation.sql',
      'utf8',
    ),
    readFile('supabase/tests/group_relation_foundation.test.sql', 'utf8'),
  ]);
  const migrationWithoutComments = migrationSource.replace(/--[^\r\n]*/g, '');
  const migrationStatements = migrationWithoutComments
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

  assert.equal(migrationStatements.length, 5);
  assert.ok(
    migrationStatements.every((statement) =>
      /^create\s+(?:schema|table|index)\b/i.test(statement),
    ),
  );
  const [
    schemaStatement,
    domainUsersStatement,
    groupsStatement,
    currentMembershipsStatement,
    groupIndexStatement,
  ] = migrationStatements;
  assert.doesNotMatch(
    migrationWithoutComments,
    /\b(?:drop|rename|truncate|reset|force|seed)\b/i,
  );
  assert.doesNotMatch(
    migrationWithoutComments,
    /(?:^|;)\s*(?:insert|update|delete|merge|copy)\b/im,
  );
  assert.doesNotMatch(
    migrationWithoutComments,
    /\b(?:create\s+(?:or\s+replace\s+)?function|policy|row\s+level\s+security|grant|revoke|trigger)\b/i,
  );
  assert.doesNotMatch(
    migrationWithoutComments,
    /\b(?:email|display_name|timezone|title|role|creator|created_at|updated_at|timestamp|status|tombstone|history|audit)\b/i,
  );
  assert.match(schemaStatement, /^create schema if not exists private$/i);
  assert.match(
    domainUsersStatement,
    /^create table private\.domain_users\s*\([\s\S]*id uuid not null default gen_random_uuid\(\)[\s\S]*auth_user_id uuid,[\s\S]*primary key \(id\)[\s\S]*unique \(auth_user_id\)[\s\S]*references auth\.users \(id\)[\s\S]*on delete set null[\s\S]*\)$/i,
  );
  assert.match(
    groupsStatement,
    /^create table private\.groups\s*\([\s\S]*id uuid not null default gen_random_uuid\(\)[\s\S]*primary key \(id\)[\s\S]*\)$/i,
  );
  assert.match(
    currentMembershipsStatement,
    /^create table private\.current_memberships\s*\([\s\S]*id uuid not null default gen_random_uuid\(\)[\s\S]*user_id uuid not null[\s\S]*group_id uuid not null[\s\S]*is_active boolean not null default false[\s\S]*primary key \(id\)[\s\S]*references private\.domain_users \(id\)[\s\S]*on delete restrict[\s\S]*references private\.groups \(id\)[\s\S]*on delete restrict[\s\S]*unique \(user_id, group_id\)[\s\S]*\)$/i,
  );
  assert.match(
    groupIndexStatement,
    /^create index current_memberships_group_id_idx\s+on private\.current_memberships \(group_id\)$/i,
  );

  const apiSection = activeConfig.match(
    /^\[api\]\s*$([\s\S]*?)(?=^\[[^\]]+\]\s*$)/m,
  );
  assert.notEqual(apiSection, null);
  const exposedSchemaAssignment = apiSection[1].match(
    /^schemas\s*=\s*\[([^\]]*)\]\s*$/m,
  );
  assert.notEqual(exposedSchemaAssignment, null);
  const exposedSchemas = [
    ...exposedSchemaAssignment[1].matchAll(/"([^"]+)"/g),
  ].map((match) => match[1]);
  assert.equal(exposedSchemas.includes('private'), false);

  assert.match(structuralTestSource, /^begin;/i);
  assert.match(structuralTestSource, /select plan\(54\);/i);
  assert.match(structuralTestSource, /select \* from finish\(\);\s*rollback;\s*$/i);
  assert.doesNotMatch(structuralTestSource, /\bcommit\b/i);
  assert.doesNotMatch(
    structuralTestSource,
    /\b(?:create\s+(?:or\s+replace\s+)?function|policy|row\s+level\s+security|grant|revoke|trigger|alter\s+table)\b/i,
  );
  for (const testId of ['TST-003', 'TST-004', 'TST-046', 'TST-061']) {
    assert.match(structuralTestSource, new RegExp(`\\b${testId}\\b`));
  }

  const gitignoreLines = gitignoreSource.split(/\r?\n/);
  for (const exclusion of [
    '/supabase/.temp/',
    '/supabase/.branches/',
  ]) {
    assert.equal(
      gitignoreLines.filter((line) => line === exclusion).length,
      1,
      `${exclusion} must appear exactly once`,
    );
  }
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
  assert.match(appSource, /useState<TodayCameraPermissionStatus>/);
  assert.match(screenSource, /todayPrePostMock/);
  assert.match(screenSource, /todayThemeMock/);
  assert.match(screenSource, /todayTimezoneMock/);
  assert.match(screenSource, /todayCameraPermissionMock/);
  assert.match(screenSource, /TodayPostScreen/);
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
    /timezoneStatus === 'valid' && !isOwnThemePostCompleted \? \(\s*<ThemeState[\s\S]*status={themeStatus}/,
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

test('Today camera permission has three explicit states in source structure', async () => {
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const readySource = screenSource.slice(
    screenSource.indexOf('function ThemeReadyState'),
    screenSource.indexOf('function CameraPermissionCheckingState'),
  );

  assert.match(mockSource, /'checking' \| 'granted' \| 'denied'/);
  assert.match(readySource, /cameraPermissionStatus === 'checking'/);
  assert.match(readySource, /cameraPermissionStatus === 'denied'/);
  assert.match(readySource, /cameraPermissionStatus === 'granted'/);
  assert.match(screenSource, /testID="today-camera-permission-checking"/);
  assert.match(screenSource, /testID="today-camera-permission-denied"/);
  assert.match(screenSource, /testID="today-camera-action"/);
});

test('Today camera permission fail-closed branches exclude camera callback in source structure', async () => {
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const checkingSource = screenSource.slice(
    screenSource.indexOf('function CameraPermissionCheckingState'),
    screenSource.indexOf('function CameraPermissionDeniedState'),
  );
  const deniedSource = screenSource.slice(
    screenSource.indexOf('function CameraPermissionDeniedState'),
    screenSource.indexOf('function CameraAction'),
  );
  const actionSource = screenSource.slice(
    screenSource.indexOf('function CameraAction'),
    screenSource.indexOf('function ThemeErrorState'),
  );

  assert.doesNotMatch(checkingSource, /onCameraPress|today-camera-action/);
  assert.doesNotMatch(deniedSource, /onCameraPress|today-camera-action/);
  assert.match(actionSource, /onPress={onCameraPress}/);
  assert.match(actionSource, /testID="today-camera-action"/);
  assert.match(checkingSource, /accessibilityRole="progressbar"/);
  assert.match(deniedSource, /accessibilityRole="alert"/);
  assert.match(deniedSource, /accessibilityRole="button"/);
});

test('Today camera permission retry wiring clears timers in source structure', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');

  assert.match(appSource, /onCameraPermissionRetry={handleCameraPermissionRetry}/);
  assert.match(appSource, /setCameraPermissionStatus\('checking'\)/);
  assert.match(appSource, /setCameraPermissionStatus\('granted'\)/);
  assert.ok(
    (
      appSource.match(
        /clearTimeout\(cameraPermissionRetryTimeout\.current\)/g,
      ) ?? []
    ).length >= 2,
  );
  assert.match(
    appSource,
    /useEffect\([\s\S]*clearTimeout\(cameraPermissionRetryTimeout\.current\)/,
  );
  assert.match(
    screenSource,
    /accessibilityHint={denied\.retryAccessibilityHint}[\s\S]*accessibilityLabel={denied\.retryAccessibilityLabel}[\s\S]*accessibilityRole="button"[\s\S]*onPress={onRetry}/,
  );
  assert.match(mockSource, /local mockでもう一度確認します/);
});

test('Today timezone and theme gates remain ahead of camera permission in source structure', async () => {
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const timezoneGateSource = screenSource.slice(
    screenSource.indexOf('export function TodayPrePostScreen'),
    screenSource.indexOf('function ThemeState'),
  );
  const themeStateSource = screenSource.slice(
    screenSource.indexOf('function ThemeState'),
    screenSource.indexOf('function TimezoneCheckingState'),
  );

  assert.match(
    timezoneGateSource,
    /timezoneStatus === 'valid' && !isOwnThemePostCompleted \? \(\s*<ThemeState[\s\S]*cameraPermissionStatus={cameraPermissionStatus}/,
  );
  assert.doesNotMatch(timezoneGateSource, /CameraAction|today-camera-action/);
  assert.match(themeStateSource, /status === 'loading'/);
  assert.match(themeStateSource, /status === 'ready'/);
  assert.match(themeStateSource, /status === 'error'/);
  assert.match(
    themeStateSource,
    /status === 'ready' \? \(\s*<ThemeReadyState[\s\S]*cameraPermissionStatus={cameraPermissionStatus}/,
  );
});

test('Today pre-post switch requires own completed Theme Post in source structure', async () => {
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

  assert.match(
    mockSource,
    /'none'[\s\S]*'pending'[\s\S]*'uploading'[\s\S]*'failed'[\s\S]*'completed'/,
  );
  assert.match(
    appSource,
    /useState<TodayOwnThemePostStatus>\(\s*todayPostMock\.initialOwnThemePostStatus,?\s*\)/,
  );
  assert.match(appSource, /ownThemePostStatus={ownThemePostStatus}/);
  assert.match(
    gateSource,
    /const isOwnThemePostCompleted = ownThemePostStatus === 'completed'/,
  );
  assert.match(
    gateSource,
    /timezoneStatus === 'valid' && isOwnThemePostCompleted \? \(\s*<TodayPostScreen/,
  );
  assert.match(
    gateSource,
    /timezoneStatus === 'valid' && !isOwnThemePostCompleted \? \(\s*<ThemeState/,
  );
});

test('Today completed screen preserves required source and focus order in source structure', async () => {
  const postScreenSource = await readFile(
    'src/screens/TodayPostScreen.tsx',
    'utf8',
  );
  const orderedMarkers = [
    'today-own-theme-post',
    'today-photo-placeholder',
    'today-group-progress-',
    '<OtherAvailability',
    'today-secondary-camera-action',
  ];
  const positions = orderedMarkers.map((marker) =>
    postScreenSource.indexOf(marker),
  );

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(postScreenSource, /accessibilityRole="image"/);
  assert.match(postScreenSource, /accessibilityRole="summary"/);
  assert.match(postScreenSource, /todayPrePostMock\.themeTitle/);
  assert.match(postScreenSource, /minHeight: 44/);
  assert.match(postScreenSource, /minHeight: 48/);
});

test('Today Group progress fixtures are non-ranking and count-consistent in source structure', async () => {
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const postScreenSource = await readFile(
    'src/screens/TodayPostScreen.tsx',
    'utf8',
  );

  assert.match(mockSource, /'empty' \| 'partial' \| 'complete'/);
  assert.match(mockSource, /memberCount: 3,[\s\S]*otherMemberCount: 2/);
  assert.match(
    mockSource,
    /empty: {[\s\S]*otherCompletedCount: 0,[\s\S]*3人中1人/,
  );
  assert.match(
    mockSource,
    /partial: {[\s\S]*otherCompletedCount: 1,[\s\S]*3人中2人/,
  );
  assert.match(
    mockSource,
    /complete: {[\s\S]*otherCompletedCount: 2,[\s\S]*3人全員/,
  );
  assert.match(postScreenSource, /progress\.stateLabel/);
  assert.match(postScreenSource, /progress\.summary/);
  assert.doesNotMatch(
    `${mockSource}\n${postScreenSource}`,
    /ranking|ランキング|人気|順位|貢献度/i,
  );
});

test('Today Other availability derives only from own completion in source structure', async () => {
  const screenSource = await readFile(
    'src/screens/TodayPrePostScreen.tsx',
    'utf8',
  );
  const postScreenSource = await readFile(
    'src/screens/TodayPostScreen.tsx',
    'utf8',
  );

  assert.match(
    screenSource,
    /const isOwnThemePostCompleted = ownThemePostStatus === 'completed'/,
  );
  assert.match(
    screenSource,
    /isOtherAvailable={isOwnThemePostCompleted}/,
  );
  assert.doesNotMatch(
    screenSource,
    /isOtherAvailable={groupProgressStatus|isOtherAvailable={.*progress/,
  );
  assert.match(postScreenSource, /isAvailable \? \(\s*<Pressable/);
  assert.match(postScreenSource, /testID="today-other-action"/);
});

test('Today Photo placeholder and local actions avoid Video and false success in source structure', async () => {
  const packageJson = await readJson('package.json');
  const postScreenSource = await readFile(
    'src/screens/TodayPostScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/today.ts', 'utf8');
  const dependencies = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  assert.match(mockSource, /local mock placeholder/);
  assert.match(postScreenSource, /todayPostMock\.thumbnailAccessibilityLabel/);
  assert.match(postScreenSource, /setLocalActionNotice\('other'\)/);
  assert.match(postScreenSource, /setLocalActionNotice\('secondaryAction'\)/);
  assert.match(postScreenSource, /accessibilityLiveRegion="polite"/);
  assert.match(mockSource, /まだ接続されていません/);
  assert.doesNotMatch(postScreenSource, /Video|video|Picker|upload|保存しました/);
  assert.equal(dependencies['expo-video'], undefined);
  assert.equal(dependencies['expo-image-picker'], undefined);
});

test('Reader local mock is an explicit completed-only preview with Photo pages', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/reader.ts', 'utf8');

  assert.match(mockSource, /'editing' \| 'reviewing' \| 'completed'/);
  assert.match(mockSource, /initialPreview: 'group'/);
  assert.match(mockSource, /status: 'completed'/);
  assert.match(mockSource, /status: 'reviewing'/);
  assert.equal(
    (mockSource.match(/placeholderLabel: 'Photo placeholder'/g) ?? []).length,
    3,
  );
  assert.match(appSource, /useState<LocalMockPreview>\(editorMock\.initialPreview\)/);
  assert.match(appSource, /localMockPreview === 'reader'/);
  assert.match(appSource, /<ReaderScreen[\s\S]*zine={readerZine}/);
  assert.match(
    appSource,
    /readerPreviewZine === 'not-completed'\s*\? readerMock\.unavailableZine\s*: readerMock\.completedZine/,
  );
});

test('Reader, Group, and Editor local presentation states are connected without new timers in source structure', async () => {
  const appSource = await readFile('App.tsx', 'utf8');

  assert.match(appSource, /useState<ReaderPresentationState>\(readerMock\.initialPresentationState\)/);
  assert.match(appSource, /useState<GroupScreenStatus>\(groupMock\.initialScreenStatus\)/);
  assert.match(appSource, /useState<EditorScreenStatus>\(editorScreenStateMock\.initialStatus\)/);
  assert.match(appSource, /setReaderPresentationState\('retrying'\)/);
  assert.match(appSource, /setGroupScreenStatus\('retrying'\)/);
  assert.match(appSource, /setEditorScreenStatus\('retrying'\)/);
  assert.match(appSource, /onRetry={handleReaderRetry}/);
  assert.match(appSource, /onRetry={handleGroupRetry}/);
  assert.match(appSource, /onRetry={handleEditorRetry}/);
});

test('Editor lock local mock displays every CMP-005 lock state without color-only meaning', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/editor.ts', 'utf8');
  const screenSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');

  assert.match(appSource, /localMockPreview === 'editor'/);
  assert.match(appSource, /<EditorLockScreen[\s\S]*screenStatus={editorScreenStatus}/);
  assert.match(mockSource, /'free'[\s\S]*'mine'[\s\S]*'other'[\s\S]*'expired'[\s\S]*'completed'/);
  assert.match(screenSource, /testID={`editor-lock-badge-\$\{page\.lockStatus\}`}/);
  assert.match(screenSource, /lockBadgeLabel.*page\.lockLabel/s);
  assert.match(screenSource, /lockBadgeStyles: Record<EditorLockStatus, object>/);
  assert.match(screenSource, /free: \{ backgroundColor: color\.onActionPrimary \}/);
  assert.match(screenSource, /completed: \{ backgroundColor: color\.onActionPrimary \}/);
});

test('Editor lock local mock fails closed and names the other member in source structure', async () => {
  const mockSource = await readFile('src/mocks/editor.ts', 'utf8');
  const screenSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const readySource = screenSource.slice(
    screenSource.indexOf('export function EditorLockScreen'),
    screenSource.indexOf('function EditorLoadingState'),
  );

  assert.match(mockSource, /memberName: 'みのり'/);
  assert.match(screenSource, /編集中: \{page\.memberName\}/);
  assert.match(mockSource, /残り 00:42（静的表示）/);
  assert.match(mockSource, /他Memberのlockは利用できないため、read-onlyです。/);
  assert.match(mockSource, /接続確認ができない、または状態不明のため、read-onlyです。/);
  assert.match(mockSource, /permanently lockedのため、read-onlyです。/);
  assert.doesNotMatch(readySource, /Pressable|onPress|useState|setTimeout|save\(/);
  assert.doesNotMatch(
    `${mockSource}\n${screenSource}`,
    /Supabase|heartbeat|Public|Video/i,
  );
});

test('Editor lock local mock keeps current page then page list in accessible source order', async () => {
  const screenSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const orderedMarkers = [
    'editor-lock-heading',
    'editor-current-page',
    'editor-page-list',
    'editor-lock-badge-${page.lockStatus}',
  ];
  const positions = orderedMarkers.map((marker) => screenSource.indexOf(marker));

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(screenSource, /SafeAreaView/);
  assert.match(screenSource, /ScrollView/);
  assert.match(screenSource, /accessibilityRole="summary"/);
  assert.match(screenSource, /accessibilityRole="text"/);
  assert.match(screenSource, /accessibilityLabel={page\.lockAccessibilityLabel}/);
});

test('Group overview is a read-only local mock with an independent Group Color', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/group.ts', 'utf8');
  const screenSource = await readFile('src/screens/GroupScreen.tsx', 'utf8');

  assert.match(appSource, /localMockPreview === 'group'/);
  assert.match(appSource, /<GroupScreen[\s\S]*onOpenCompletedZine={handleOpenCompletedGroupZine}/);
  assert.match(mockSource, /groupColor: '#315A74'/);
  assert.match(mockSource, /active: true/);
  assert.match(mockSource, /independent from the Today theme surface/);
  assert.match(screenSource, /testID="group-color"/);
  assert.match(screenSource, /backgroundColor: groupMock\.groupColor/);
  assert.match(screenSource, /testID="group-members"/);
  assert.match(screenSource, /testID="group-progress"/);
  assert.doesNotMatch(
    `${mockSource}\n${screenSource}`,
    /ranking|rank|popular|popularity|contribution|Admin|owner/i,
  );
});

test('Group overview keeps Photo placeholders and only completed ZINE Reader callback enabled in source structure', async () => {
  const mockSource = await readFile('src/mocks/group.ts', 'utf8');
  const screenSource = await readFile('src/screens/GroupScreen.tsx', 'utf8');
  const appSource = await readFile('App.tsx', 'utf8');

  assert.equal(
    (mockSource.match(/accessibilityLabel: 'Photo placeholder/g) ?? []).length,
    6,
  );
  assert.match(screenSource, /testID={`group-photo-placeholder-\$\{post\.id\}`}/);
  assert.match(mockSource, /status: 'editing'/);
  assert.match(mockSource, /status: 'reviewing'/);
  assert.match(mockSource, /status: 'completed'/);
  assert.match(screenSource, /const isCompleted = zine\.status === 'completed'/);
  assert.match(screenSource, /disabled={!isCompleted}/);
  assert.match(screenSource, /onPress={isCompleted \? onOpenCompletedZine : undefined}/);
  assert.match(screenSource, /accessibilityState={{ disabled: !isCompleted }}/);
  assert.match(appSource, /setLocalMockPreview\('reader'\)/);
});

test('Group overview keeps a meaningful accessible source order and excludes out-of-scope features', async () => {
  const mockSource = await readFile('src/mocks/group.ts', 'utf8');
  const screenSource = await readFile('src/screens/GroupScreen.tsx', 'utf8');
  const orderedMarkers = [
    'group-overview-heading',
    'group-members',
    'group-progress',
    'group-photo-grid',
    'group-current-zines',
  ];
  const positions = orderedMarkers.map((marker) => screenSource.indexOf(marker));

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(screenSource, /SafeAreaView/);
  assert.match(screenSource, /ScrollView/);
  assert.match(screenSource, /accessibilityRole="summary"/);
  assert.match(screenSource, /accessibilityRole="button"/);
  assert.match(screenSource, /minHeight: 48/);
  assert.doesNotMatch(
    `${mockSource}\n${screenSource}`,
    /Public|Video|Invite|settings|remove member|delete group|Editor|Final Review/i,
  );
});

test('Reader fails closed for non-completed ZINEs in source structure', async () => {
  const readerSource = await readFile(
    'src/screens/ReaderScreen.tsx',
    'utf8',
  );
  const unavailableSource = readerSource.slice(
    readerSource.indexOf('testID="reader-unavailable"') - 400,
    readerSource.indexOf('      </ScrollView>'),
  );

  assert.match(readerSource, /const isCompleted = zine\.status === 'completed'/);
  assert.match(
    readerSource,
    /const hasReadablePages = isCompleted && zine\.pages\.length > 0/,
  );
  assert.match(unavailableSource, /testID="reader-unavailable"/);
  assert.doesNotMatch(
    unavailableSource,
    /reader-photo-placeholder|reader-page-controls/,
  );
  assert.match(unavailableSource, /accessibilityRole="alert"/);
});

test('Reader page controls keep navigation within Photo page boundaries in source structure', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const readerSource = await readFile(
    'src/screens/ReaderScreen.tsx',
    'utf8',
  );

  assert.match(readerSource, /Math\.max\(0, currentIndex - 1\)/);
  assert.match(readerSource, /Math\.min\(lastPageIndex, currentIndex \+ 1\)/);
  assert.match(readerSource, /disabled={isFirstPage}/);
  assert.match(readerSource, /disabled={isLastPage}/);
  assert.match(readerSource, /accessibilityState={{ disabled: isFirstPage }}/);
  assert.match(readerSource, /accessibilityState={{ disabled: isLastPage }}/);
  assert.match(readerSource, /testID="reader-previous-page"/);
  assert.match(readerSource, /testID="reader-next-page"/);
  assert.match(appSource, /onBack={handleReaderBack}/);
  assert.match(appSource, /setLocalMockPreview\('today'\)/);
});

test('Reader keeps Back, work, Photo, and controls in accessible source order', async () => {
  const readerSource = await readFile(
    'src/screens/ReaderScreen.tsx',
    'utf8',
  );
  const markers = [
    'reader-back',
    'reader-zine-title',
    'reader-photo-placeholder',
    'reader-page-controls',
  ];
  const positions = markers.map((marker) => readerSource.indexOf(marker));

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(readerSource, /accessibilityRole="button"/);
  assert.match(readerSource, /accessibilityRole="image"/);
  assert.match(readerSource, /accessibilityHint={readerMock\.controls\.backHint}/);
  assert.match(readerSource, /previousDisabledHint/);
  assert.match(readerSource, /nextDisabledHint/);
  assert.match(readerSource, /SafeAreaView/);
  assert.match(readerSource, /ScrollView/);
  assert.match(readerSource, /minHeight: 44/);
  assert.match(readerSource, /minHeight: 48/);
});

test('Reader, Group, and Editor source wiring uses timer-free local Retry without guaranteeing component behavior', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const editorMockSource = await readFile('src/mocks/editor.ts', 'utf8');
  const retrySource = appSource.slice(
    appSource.indexOf('const handleReaderRetry'),
    appSource.indexOf("if (localMockPreview === 'reader')"),
  );

  assert.match(
    appSource,
    /useState<ReaderPresentationState>\(readerMock\.initialPresentationState\)/,
  );
  assert.match(
    appSource,
    /useState<GroupScreenStatus>\(groupMock\.initialScreenStatus\)/,
  );
  assert.match(
    appSource,
    /useState<EditorScreenStatus>\(editorScreenStateMock\.initialStatus\)/,
  );
  assert.match(retrySource, /setReaderPresentationState\('retrying'\)/);
  assert.match(retrySource, /setGroupScreenStatus\('retrying'\)/);
  assert.match(retrySource, /setEditorScreenStatus\('retrying'\)/);
  assert.doesNotMatch(retrySource, /setTimeout|fetch\(|Supabase/i);
  assert.match(
    appSource,
    /onRetry={handleReaderRetry}[\s\S]*presentationState={readerPresentationState}/,
  );
  assert.match(
    appSource,
    /onRetry={handleGroupRetry}[\s\S]*status={groupScreenStatus}/,
  );
  assert.match(
    appSource,
    /onRetry={handleEditorRetry}[\s\S]*screenStatus={editorScreenStatus}/,
  );
  assert.match(editorMockSource, /データは変更されていません/);
});

test('README keeps resilient local screen-state scope and acceptance boundaries explicit', async () => {
  const readmeSource = await readFile('README.md', 'utf8');

  assert.match(
    readmeSource,
    /Reader、Group、Editorはそれぞれloading \/ ready \/ error \/ retryingをlocal presentation stateとして表示できる/,
  );
  assert.match(
    readmeSource,
    /実通信、実Server、timer、component behavior testではない/,
  );
  assert.match(readmeSource, /M-001全体.*未完了/);
  assert.match(
    readmeSource,
    /visual、実機のDynamic Type、Safe Area、VoiceOver acceptanceは未完了/,
  );
});

test('Reader mock excludes Video, Public, and unresolved Reader additions in source structure', async () => {
  const packageJson = await readJson('package.json');
  const readerSource = await readFile(
    'src/screens/ReaderScreen.tsx',
    'utf8',
  );
  const mockSource = await readFile('src/mocks/reader.ts', 'utf8');
  const readmeSource = await readFile('README.md', 'utf8');
  const dependencies = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  assert.doesNotMatch(
    `${readerSource}\n${mockSource}`,
    /Video|video|Public|public|END|Reaction|Comment|Inspire|Credit/i,
  );
  assert.equal(dependencies['expo-router'], undefined);
  assert.equal(dependencies['expo-video'], undefined);
  assert.match(readmeSource, /Completed ZINEだけを表示するReader/);
  assert.match(readmeSource, /`TST-021`を完了扱いにしない/);
  assert.match(
    readmeSource,
    /`SCR-RDR-001`、`CMP-002`、`CMP-007`、M1全体も未完了/,
  );
});

test('README keeps Today local mock and external permission boundaries explicit', async () => {
  const readmeSource = await readFile('README.md', 'utf8');

  assert.match(readmeSource, /Theme loading \/ error \/ retry/);
  assert.match(
    readmeSource,
    /Group timezone checking \/ fail-closed error \/ retry(?:を|、)/,
  );
  assert.match(readmeSource, /実ServerによるGroup timezone/);
  assert.match(
    readmeSource,
    /Camera permission checking \/ denied \/ retryをlocal mockで実装済み/,
  );
  assert.match(readmeSource, /実OSのCamera permission API/);
  assert.match(readmeSource, /Today投稿後、Photo placeholder/);
  assert.match(readmeSource, /pending \/ uploading \/ failedはcompletedとして扱わず/);
  assert.match(readmeSource, /他Memberの進捗やGroup progressからOtherを解放しない/);
  assert.match(readmeSource, /実Photo asset、Picker、upload、投稿保存との接続/);
  assert.match(readmeSource, /`SCR-TOD-002`/);
  assert.match(readmeSource, /`CMP-002`全体/);
  assert.match(readmeSource, /`TST-009` \/ `TST-042`/);
  assert.match(
    readmeSource,
    /`SCR-TOD-001`、`SCR-TOD-002`[\s\S]*M1全体を完了扱いにしない/,
  );
  assert.match(readmeSource, /実OS Camera permission deniedとの接続/);
  assert.match(readmeSource, /固定Noise/);
  assert.match(readmeSource, /VoiceOver/);
});

test('DEC-042 Group Membership helper remains a static-only owner boundary', async () => {
  const paths = {
    existingMigration:
      'supabase/migrations/20260810000000_create_group_relation_foundation.sql',
    helperMigration:
      'supabase/migrations/20260827000000_create_group_membership_helper.sql',
    existingTest: 'supabase/tests/group_relation_foundation.test.sql',
    helperTest: 'supabase/tests/group_membership_helper.test.sql',
  };
  const [
    existingMigrationSource,
    helperMigrationSource,
    existingTestSource,
    helperTestSource,
  ] = await Promise.all([
    readFile(paths.existingMigration, 'utf8'),
    readFile(paths.helperMigration, 'utf8'),
    readFile(paths.existingTest, 'utf8'),
    readFile(paths.helperTest, 'utf8'),
  ]);
  const sha256 = (source) =>
    createHash('sha256').update(source).digest('hex');

  assert.equal(
    sha256(existingMigrationSource),
    '2059ebd41d5f03c5bdf317e089c6baa062972198149b94c062df66d153cfd5a8',
  );
  assert.equal(
    sha256(existingTestSource),
    'cf964377311d45d4a212617ae8bc3de9afecda4c5fc45ef7ea71541255c5fd8c',
  );
  assert.equal(
    sha256(helperMigrationSource),
    'e537b9f193dd1856a164ffec6dd2d3449641a8bc39195048dc2d42893fa4b512',
  );

  const migrationSource = helperMigrationSource.replace(/--[^\r\n]*/g, '');
  assert.match(migrationSource, /^\s*begin\s*;[\s\S]*commit\s*;\s*$/i);
  assert.equal((migrationSource.match(/\bbegin\s*;/gi) ?? []).length, 1);
  assert.equal((migrationSource.match(/\bcommit\s*;/gi) ?? []).length, 1);
  assert.match(
    migrationSource,
    /create\s+function\s+private[.]is_active_group_member\s*\(\s*target_group_id\s+uuid\s*\)\s*returns\s+boolean\s+language\s+sql\s+stable\s+security\s+definer\s+set\s+search_path\s*=\s*''/i,
  );
  assert.equal(
    (
      migrationSource.match(
        /\bcreate\s+function\s+private[.]is_active_group_member\b/gi,
      ) ?? []
    ).length,
    1,
  );
  assert.match(migrationSource, /\bauth[.]uid\s*\(\s*\)/i);
  assert.match(migrationSource, /\bprivate[.]domain_users\b/i);
  assert.match(migrationSource, /\bprivate[.]groups\b/i);
  assert.match(migrationSource, /\bprivate[.]current_memberships\b/i);
  const matchingMembershipsCte = migrationSource.match(
    /matching_current_memberships\s+as\s*\(([\s\S]*?)\)\s*select/i,
  )?.[1];
  assert.notEqual(matchingMembershipsCte, undefined);
  assert.match(
    migrationSource,
    /\(\s*select\s+pg_catalog[.]count\s*\(\s*\*\s*\)\s+from\s+matching_domain_users\s*\)\s*=\s*1[\s\S]*select\s+pg_catalog[.]count\s*\(\s*\*\s*\)\s*=\s*1\s+and\s+pg_catalog[.]bool_and\s*\(\s*membership[.]is_active\s*\)\s+is\s+true\s+from\s+matching_current_memberships\s+as\s+membership/i,
  );
  assert.match(
    matchingMembershipsCte,
    /select\s+current_membership[.]is_active\s+from/i,
  );
  assert.doesNotMatch(
    matchingMembershipsCte,
    /\bwhere\b[\s\S]*\bcurrent_membership[.]is_active\b/i,
  );

  const orderedMigrationMarkers = [
    /^\s*begin\s*;/i,
    /create\s+function\s+private[.]is_active_group_member/i,
    /revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+public\s*;/i,
    /revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+anon\s*;/i,
    /revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+authenticated\s*;/i,
    /revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+service_role\s*;/i,
    /commit\s*;\s*$/i,
  ].map((pattern) => migrationSource.search(pattern));
  assert.ok(orderedMigrationMarkers.every((position) => position >= 0));
  assert.deepEqual(
    orderedMigrationMarkers,
    [...orderedMigrationMarkers].sort((left, right) => left - right),
  );
  assert.doesNotMatch(
    migrationSource,
    /\b(?:create\s+or\s+replace|format\s*\(|quote_ident|language\s+plpgsql|leakproof|strict|owner\s+to|grant|policy|trigger|enable\s+row\s+level\s+security|disable\s+row\s+level\s+security|force\s+row\s+level\s+security|create\s+(?:table|schema|index|role)|alter\s+(?:table|function|owner)|drop|truncate|seed)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /(?:^|;)\s*(?:insert|update|delete|merge|copy|execute)\b/im,
  );

  assert.match(helperTestSource, /^\s*begin\s*;/i);
  assert.match(helperTestSource, /select\s+plan\(27\)\s*;/i);
  assert.match(
    helperTestSource,
    /select\s+\*\s+from\s+finish\(\)\s*;\s*rollback\s*;\s*$/i,
  );
  assert.doesNotMatch(helperTestSource, /\bcommit\b/i);
  assert.equal(
    (helperTestSource.match(/^select\s+ok\s*\(/gim) ?? []).length,
    27,
  );
  const helperOkBlocks = [];
  let currentHelperOkBlock;
  for (const line of helperTestSource.split(/\r?\n/)) {
    if (/^select\s+ok\s*\(/i.test(line)) {
      assert.equal(
        currentHelperOkBlock,
        undefined,
        'each helper SELECT ok block must close before the next block',
      );
      currentHelperOkBlock = [line];
      continue;
    }
    if (currentHelperOkBlock !== undefined) {
      currentHelperOkBlock.push(line);
      if (/^\);\s*$/.test(line)) {
        helperOkBlocks.push(currentHelperOkBlock);
        currentHelperOkBlock = undefined;
      }
    }
  }
  assert.equal(
    currentHelperOkBlock,
    undefined,
    'the final helper SELECT ok block must be closed',
  );
  assert.equal(helperOkBlocks.length, 27);
  const helperOkBlockFor = (description) => {
    const matchingBlocks = helperOkBlocks.filter(
      (block) => block.at(-2)?.trim() === `'${description}'`,
    );
    assert.equal(
      matchingBlocks.length,
      1,
      `${description} must identify one standalone SELECT ok block`,
    );
    return matchingBlocks[0].join('\n');
  };
  const publicExecuteBlock = helperOkBlockFor(
    'PUBLIC has no EXECUTE privilege',
  );
  const authenticatedExecuteBlock = helperOkBlockFor(
    'authenticated has EXECUTE privilege',
  );
  assert.match(publicExecuteBlock, /privilege[.]grantee\s*=\s*0/i);
  assert.match(
    publicExecuteBlock,
    /privilege[.]privilege_type\s*=\s*'execute'/i,
  );
  assert.equal(
    (publicExecuteBlock.match(/\bNOT\s+EXISTS\s*\(/gi) ?? []).length,
    1,
  );
  assert.doesNotMatch(
    publicExecuteBlock.replace(/\bNOT\s+EXISTS\s*\(/gi, ''),
    /\bEXISTS\s*\(/i,
  );
  assert.match(
    authenticatedExecuteBlock,
    /grantee[.]rolname\s*=\s*'authenticated'/i,
  );
  assert.match(
    authenticatedExecuteBlock,
    /privilege[.]privilege_type\s*=\s*'execute'/i,
  );
  assert.equal(
    (authenticatedExecuteBlock.match(/\bEXISTS\s*\(/gi) ?? []).length,
    1,
  );
  assert.doesNotMatch(
    authenticatedExecuteBlock,
    /\bNOT\s+EXISTS\s*\(/i,
  );
  assert.deepEqual(
    [...new Set(helperTestSource.match(/\bTST-\d+\b/g) ?? [])].sort(),
    ['TST-004', 'TST-061'],
  );
  assert.match(helperTestSource, /helper_language[.]lanname\s*=\s*'sql'/i);
  assert.match(helperTestSource, /provolatile\s*=\s*'s'/i);
  assert.match(helperTestSource, /prosecdef/i);
  assert.match(helperTestSource, /proleakproof/i);
  assert.match(helperTestSource, /search_path=\\?\\?/i);
  assert.match(helperTestSource, /pg_catalog[.]aclexplode/i);
  assert.doesNotMatch(
    helperTestSource,
    /'authenticated has no execute privilege'/i,
  );
  assert.match(
    helperTestSource,
    /count\(\*\)\s*=\s*3[\s\S]*bool_and\(relation[.]relowner\s*=\s*helper[.]proowner\)/i,
  );
  assert.doesNotMatch(
    helperTestSource,
    /\b(?:create\s+(?:or\s+replace\s+)?function|policy|trigger|alter\s+(?:table|function)|grant|revoke|set\s+role|row_security|enable\s+row\s+level\s+security|disable\s+row\s+level\s+security|force\s+row\s+level\s+security|drop|truncate)\b/i,
  );
  assert.doesNotMatch(
    helperTestSource,
    /\b(?:deferrable|set\s+constraints|disable\s+trigger|drop\s+constraint|duplicate|unknown)\b/i,
  );
});

test('DEC-043 Group identity read RLS remains a bounded static-only artifact', async () => {
  const [migrationSourceWithComments, focusedTestSource] =
    await Promise.all([
      readFile(
        'supabase/migrations/20260828000000_create_group_identity_read_rls.sql',
        'utf8',
      ),
      readFile(
        'supabase/tests/group_identity_read_rls.test.sql',
        'utf8',
      ),
    ]);
  const migrationSource = migrationSourceWithComments.replace(
    /--[^\r\n]*/g,
    '',
  );
  const statements = migrationSource
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

  const statementPatterns = [
    /^begin$/i,
    /^create\s+table\s+public[.]groups\s*\(\s*id\s+uuid\s+primary\s+key\s+references\s+private[.]groups\s*\(\s*id\s*\)\s+on\s+delete\s+restrict\s*\)$/i,
    /^alter\s+table\s+public[.]groups\s+enable\s+row\s+level\s+security$/i,
    /^create\s+policy\s+group_identity_read_for_active_members\s+on\s+public[.]groups\s+for\s+select\s+to\s+authenticated\s+using\s*\(\s*private[.]is_active_group_member\s*\(\s*id\s*\)\s*\)$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]groups\s+from\s+public$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]groups\s+from\s+anon$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]groups\s+from\s+authenticated$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]groups\s+from\s+service_role$/i,
    /^grant\s+select\s+on\s+table\s+public[.]groups\s+to\s+authenticated$/i,
    /^revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+public$/i,
    /^revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+anon$/i,
    /^revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+authenticated$/i,
    /^revoke\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+from\s+service_role$/i,
    /^grant\s+execute\s+on\s+function\s+private[.]is_active_group_member\s*\(\s*uuid\s*\)\s+to\s+authenticated$/i,
    /^commit$/i,
  ];
  assert.equal(statements.length, statementPatterns.length);
  statements.forEach((statement, index) => {
    assert.match(statement, statementPatterns[index]);
  });

  assert.equal(
    (migrationSource.match(/\bcreate\s+policy\b/gi) ?? []).length,
    1,
  );
  assert.equal(
    (migrationSource.match(/\bfor\s+select\b/gi) ?? []).length,
    1,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bgrant\s+usage\s+on\s+schema\s+private\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bgrant\b[\s\S]*?\bon\s+(?:table\s+)?private[.](?:domain_users|groups|current_memberships)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bgrant\s+(?:insert|update|delete|truncate|references|trigger)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bfor\s+(?:insert|update|delete|all)\b|\bwith\s+check\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bforce\s+row\s+level\s+security\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\b(?:create\s+(?:or\s+replace\s+)?function|create\s+(?:role|trigger|view|materialized\s+view|schema|index)|alter\s+(?:function|owner)|owner\s+to|format\s*\(|quote_ident|language\s+plpgsql|leakproof)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /(?:^|;)\s*(?:insert|update|delete|merge|copy)\b/im,
  );
  assert.doesNotMatch(
    migrationSource,
    /\b(?:drop|truncate|rename|reset|seed|not_found|http|post|zine|asset|setting|timezone|name|color|icon|mode|lifecycle|corruption)\b/i,
  );

  assert.match(focusedTestSource, /^\s*begin\s*;/i);
  assert.match(
    focusedTestSource,
    /select\s+\*\s+from\s+finish\(\)\s*;\s*rollback\s*;\s*$/i,
  );
  assert.doesNotMatch(focusedTestSource, /\bcommit\b/i);
  const plan = Number(
    focusedTestSource.match(/select\s+plan\((\d+)\)\s*;/i)?.[1],
  );
  const assertionCount = (
    focusedTestSource.match(
      /^select\s+(?:ok|is|has_table|columns_are|col_type_is|col_not_null|col_is_pk|fk_ok|throws_ok)\s*\(/gim,
    ) ?? []
  ).length;
  assert.equal(plan, assertionCount);
  assert.deepEqual(
    [...new Set(focusedTestSource.match(/\bTST-\d+\b/g) ?? [])].sort(),
    ['TST-004', 'TST-061'],
  );
  assert.match(focusedTestSource, /array\['id'\]/i);
  assert.match(focusedTestSource, /relrowsecurity/i);
  assert.match(focusedTestSource, /relforcerowsecurity/i);
  assert.match(focusedTestSource, /policy[.]cmd\s*=\s*'select'/i);
  assert.match(
    focusedTestSource,
    /private[.]is_active_group_member\(id\)/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has select and no other table privilege/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has helper execute privilege/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has no direct privilege on the private relations/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has no usage privilege on the private schema/i,
  );
  assert.match(
    focusedTestSource,
    /an exact-one active member reads only the target group identity/i,
  );
  assert.match(focusedTestSource, /anon cannot read/i);
  for (const operation of ['insert', 'update', 'delete']) {
    assert.match(
      focusedTestSource,
      new RegExp(`authenticated cannot ${operation} a Group identity`, 'i'),
    );
  }
  assert.doesNotMatch(
    focusedTestSource,
    /\b(?:alter\s+table|drop\s+constraint|disable\s+trigger|set\s+constraints|deferrable|grant|revoke|create\s+(?:or\s+replace\s+)?function|create\s+policy|force\s+row\s+level\s+security|not_found|http)\b/i,
  );
  assert.doesNotMatch(focusedTestSource, /(?:^|;)\s*truncate\b/im);
});

test('DEC-044 Group Post foundation RLS remains a bounded static-only artifact', async () => {
  const [migrationSourceWithComments, focusedTestSource] =
    await Promise.all([
      readFile(
        'supabase/migrations/20260907000000_create_group_post_foundation_rls.sql',
        'utf8',
      ),
      readFile(
        'supabase/tests/group_post_foundation_rls.test.sql',
        'utf8',
      ),
    ]);
  const migrationSource = migrationSourceWithComments.replace(
    /--[^\r\n]*/g,
    '',
  );
  const statements = migrationSource
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

  const statementPatterns = [
    /^begin$/i,
    /^create\s+table\s+public[.]posts\s*\(\s*id\s+uuid\s+not\s+null,\s*group_id\s+uuid\s+not\s+null\s+references\s+private[.]groups\s*\(\s*id\s*\)\s+on\s+delete\s+restrict,\s*group_local_date\s+date\s+not\s+null,\s*primary\s+key\s*\(\s*id\s*\)\s*\)$/i,
    /^alter\s+table\s+public[.]posts\s+enable\s+row\s+level\s+security$/i,
    /^create\s+policy\s+group_post_read_for_active_members\s+on\s+public[.]posts\s+for\s+select\s+to\s+authenticated\s+using\s*\(\s*private[.]is_active_group_member\s*\(\s*group_id\s*\)\s*\)$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]posts\s+from\s+public$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]posts\s+from\s+anon$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]posts\s+from\s+authenticated$/i,
    /^revoke\s+all\s+privileges\s+on\s+table\s+public[.]posts\s+from\s+service_role$/i,
    /^grant\s+select\s+on\s+table\s+public[.]posts\s+to\s+authenticated$/i,
    /^commit$/i,
  ];
  assert.equal(statements.length, statementPatterns.length);
  statements.forEach((statement, index) => {
    assert.match(statement, statementPatterns[index]);
  });

  assert.doesNotMatch(migrationSource, /\bdefault\b/i);
  assert.equal(
    (migrationSource.match(/\bcreate\s+policy\b/gi) ?? []).length,
    1,
  );
  assert.equal(
    (migrationSource.match(/\bfor\s+select\b/gi) ?? []).length,
    1,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bgrant\s+usage\s+on\s+schema\s+private\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bgrant\b[\s\S]*?\bon\s+(?:table\s+)?private[.](?:domain_users|groups|current_memberships)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bgrant\s+(?:insert|update|delete|truncate|references|trigger)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\bfor\s+(?:insert|update|delete|all)\b|\bwith\s+check\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /\b(?:create\s+(?:or\s+replace\s+)?function|create\s+(?:role|trigger|view|materialized\s+view|schema|index)|alter\s+(?:function|owner)|owner\s+to|format\s*\(|quote_ident|language\s+plpgsql|leakproof)\b/i,
  );
  assert.doesNotMatch(
    migrationSource,
    /(?:^|;)\s*(?:insert|update|delete|merge|copy)\b/im,
  );
  assert.doesNotMatch(
    migrationSource,
    /\b(?:drop|truncate|rename|reset|seed|not_found|http|solo|author|asset|content|theme|status|created_at|updated_at|deleted_at|corruption)\b/i,
  );

  assert.match(focusedTestSource, /^\s*begin\s*;/i);
  assert.match(
    focusedTestSource,
    /select\s+\*\s+from\s+finish\(\)\s*;\s*rollback\s*;\s*$/i,
  );
  assert.doesNotMatch(focusedTestSource, /\bcommit\b/i);
  const plan = Number(
    focusedTestSource.match(/select\s+plan\((\d+)\)\s*;/i)?.[1],
  );
  const assertionCount = (
    focusedTestSource.match(
      /^select\s+(?:ok|is|has_table|columns_are|col_type_is|col_not_null|col_is_pk|fk_ok|throws_ok)\s*\(/gim,
    ) ?? []
  ).length;
  assert.equal(plan, assertionCount);
  assert.deepEqual(
    [...new Set(focusedTestSource.match(/\bTST-\d+\b/g) ?? [])].sort(),
    ['TST-004', 'TST-061'],
  );
  assert.match(
    focusedTestSource,
    /array\['id',\s*'group_id',\s*'group_local_date'\]/i,
  );
  assert.match(focusedTestSource, /the Post id has no default/i);
  assert.match(focusedTestSource, /relrowsecurity/i);
  assert.match(focusedTestSource, /relforcerowsecurity/i);
  assert.match(focusedTestSource, /policy[.]cmd\s*=\s*'select'/i);
  assert.match(
    focusedTestSource,
    /private[.]is_active_group_member\(group_id\)/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has SELECT and no other table privilege/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has no direct privilege on the private relations/i,
  );
  assert.match(
    focusedTestSource,
    /authenticated has no USAGE privilege on the private schema/i,
  );
  assert.match(
    focusedTestSource,
    /an exact-one active Member reads only Posts for the target Group/i,
  );
  assert.match(focusedTestSource, /a mapped nonmember reads no Group Post/i);
  assert.match(focusedTestSource, /an inactive Member reads no Group Post/i);
  assert.match(
    focusedTestSource,
    /a Member of another Group cannot read the first Group Post/i,
  );
  assert.match(focusedTestSource, /an unmapped identity reads no Group Post/i);
  assert.match(focusedTestSource, /anon cannot read/i);
  for (const operation of ['insert', 'update', 'delete']) {
    assert.match(
      focusedTestSource,
      new RegExp(`authenticated cannot ${operation} a Group Post`, 'i'),
    );
  }
  assert.doesNotMatch(
    focusedTestSource,
    /\b(?:alter\s+table|drop\s+constraint|disable\s+trigger|set\s+constraints|deferrable|grant|revoke|create\s+(?:or\s+replace\s+)?function|create\s+policy|force\s+row\s+level\s+security|not_found|http)\b/i,
  );
  assert.doesNotMatch(focusedTestSource, /(?:^|;)\s*truncate\b/im);
});
