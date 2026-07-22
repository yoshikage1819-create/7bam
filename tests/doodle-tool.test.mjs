import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const disclaimer =
  'without guaranteeing render, tap, freehand drawing, gesture, Dynamic Type, Safe Area, or Screen Reader behavior';

test(`Doodle source keeps a Page-local layer and fixed pen only ${disclaimer}`, async () => {
  const editorSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/doodle.ts', 'utf8');

  assert.ok(editorSource.indexOf('editor-current-page') < editorSource.indexOf('<DoodleTool'));
  assert.match(toolSource, /testID="editor-page-local-doodle-layer"/);
  assert.match(toolSource, /testID="doodle-provisional-overlay"/);
  assert.match(mockSource, /fixedPen:/);
  assert.match(toolSource, /One beta pen/);
  assert.doesNotMatch(`${toolSource}\n${mockSource}`, /brush|palette|eraser|stroke selection/i);
  assert.doesNotMatch(`${toolSource}\n${mockSource}`, /DoodleAsset|DoodlePlacement/);
});

test(`Doodle source connects controls to pure local history callbacks ${disclaimer}`, async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const historySource = await readFile('src/mocks/doodleHistory.ts', 'utf8');

  for (const marker of ['doodle-undo', 'doodle-redo', 'doodle-clear-layer']) {
    assert.match(toolSource, new RegExp(`testID="${marker}"`));
  }
  assert.match(toolSource, /onPress={canUndo \? onUndo : undefined}/);
  assert.match(toolSource, /onPress={canRedo \? onRedo : undefined}/);
  assert.match(toolSource, /onPress={canClear \? onClearLayer : undefined}/);
  assert.match(appSource, /reduceLocalDoodleHistory/);
  assert.match(appSource, /type: 'undo'/);
  assert.match(appSource, /type: 'redo'/);
  assert.match(appSource, /type: 'clear'/);
  assert.match(historySource, /localDoodleHistoryLimit = 20/);
  assert.match(historySource, /future: \[\]/);
  assert.match(historySource, /function clear/);
});

test(`Doodle source fails closed for non-ready, lock, lease, completed, saving, conflict, and read-only states ${disclaimer}`, async () => {
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const historySource = await readFile('src/mocks/doodleHistory.ts', 'utf8');

  assert.match(historySource, /access\.screenStatus === 'ready'/);
  assert.match(historySource, /access\.lockStatus === 'mine'/);
  assert.match(historySource, /access\.leaseStatus === 'confirmed'/);
  assert.match(historySource, /access\.zineStatus !== 'completed'/);
  assert.match(historySource, /state\.state === 'idle' \|\| state\.state === 'drawing'/);
  assert.match(historySource, /state: 'read-only'/);
  assert.match(toolSource, /state === 'saving'/);
  assert.match(toolSource, /state === 'conflict'/);
  assert.match(toolSource, /state === 'read-only'/);
  assert.match(toolSource, /disabled={!canUndo}/);
  assert.match(toolSource, /disabled={!canRedo}/);
  assert.match(toolSource, /disabled={!canClear}/);
});

test(`Doodle source presents local expected-revision conflict and recovery boundaries accessibly ${disclaimer}`, async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const historySource = await readFile('src/mocks/doodleHistory.ts', 'utf8');
  const mockSource = await readFile('src/mocks/doodle.ts', 'utf8');

  assert.match(toolSource, /Expected local revision/);
  assert.match(toolSource, /testID="doodle-conflict"/);
  assert.match(toolSource, /automatic merge/i);
  assert.match(toolSource, /testID="doodle-conflict-retry"/);
  assert.match(toolSource, /testID="doodle-adopt-latest"/);
  assert.match(toolSource, /testID="doodle-recover-lock"/);
  assert.match(toolSource, /accessibilityRole="alert"/);
  assert.match(toolSource, /accessibilityRole="button"/);
  assert.match(toolSource, /minHeight: 48/);
  assert.match(historySource, /expectedRevision: state\.expectedRevision/);
  assert.match(historySource, /pendingSave\.expectedRevision !== action\.expectedRevision/);
  assert.match(historySource, /function toConflict/);
  assert.match(historySource, /function recoverLocalLock/);
  assert.match(appSource, /type: 'acknowledge-local-save'/);
  assert.match(appSource, /type: 'recover-local-lock'/);
  assert.match(mockSource, /did not save or automatically merge/);
});

test(
  `approved react-native-svg dependency is pinned while unapproved drawing stacks remain absent and no renderer source is mixed into the dependency-only change ${disclaimer}`,
  async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const editorSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
  const packageLock = JSON.parse(await readFile('package-lock.json', 'utf8'));
  const sourcePaths = [
    'App.tsx',
    ...(await readdir('src', { recursive: true })).filter((path) => /\.tsx?$/.test(path)).map((path) => `src/${path}`),
  ];
  const sourceContents = await Promise.all(sourcePaths.map((path) => readFile(path, 'utf8')));

  assert.match(editorSource, /testID={`editor-lock-badge-\$\{page\.lockStatus\}`}/);
  assert.match(editorSource, /testID="editor-loading"/);
  assert.match(editorSource, /testID={isRetrying \? 'editor-retrying' : 'editor-error'}/);
  assert.match(appSource, /doodleHistory={doodleHistory}/);
  const focusMarkers = ['editor-page-local-doodle-layer', 'doodle-fixed-pen', 'doodle-state-', 'doodle-provisional-overlay'];
  const positions = focusMarkers.map((marker) => toolSource.indexOf(marker));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.equal(packageJson.dependencies['react-native-svg'], '15.15.4');
  assert.equal(packageJson.dependencies.expo, '~57.0.7');
  assert.equal(packageJson.dependencies['expo-status-bar'], '~57.0.1');
  assert.equal(packageJson.dependencies.react, '19.2.3');
  assert.equal(packageJson.dependencies['react-native'], '0.86.0');
  assert.deepEqual(packageJson.scripts, {
    start: 'expo start',
    'start:offline': 'expo start --offline',
    ios: 'expo start --ios',
    lint: 'eslint .',
    typecheck: 'tsc --noEmit',
    test: 'node --test',
    'build:ios': 'expo export --platform ios --output-dir dist',
  });
  assert.equal(packageLock.lockfileVersion, 3);
  assert.equal(packageLock.packages[''].dependencies['react-native-svg'], packageJson.dependencies['react-native-svg']);
  assert.equal(packageLock.packages['node_modules/react-native-svg'].version, '15.15.4');
  assert.ok(packageLock.packages['node_modules/react-native-svg'].resolved);
  assert.ok(packageLock.packages['node_modules/react-native-svg'].integrity);

  const unapprovedDrawingPackages = [
    '@shopify/react-native-skia',
    'react-native-gesture-handler',
    'react-native-reanimated',
    'react-native-webview',
  ];
  for (const packageName of unapprovedDrawingPackages) {
    assert.equal(packageJson.dependencies[packageName], undefined);
    assert.equal(packageLock.packages[`node_modules/${packageName}`], undefined);
  }

  for (const source of sourceContents) {
    assert.doesNotMatch(source, /(?:import\s+(?:[\s\S]*?\s+from\s+)?|require\(\s*)['"]react-native-svg['"]/);
    assert.doesNotMatch(source, /(?:import\s+(?:[\s\S]*?\s+from\s+)?|require\(\s*)['"](?:@shopify\/react-native-skia|react-native-gesture-handler|react-native-reanimated|react-native-webview)['"]/);
    assert.doesNotMatch(source, /PencilKit|signature[- ]canvas|custom native module/i);
  }
  assert.doesNotMatch(toolSource, /<Canvas|<Svg/);
  },
);
