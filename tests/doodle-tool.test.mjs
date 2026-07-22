import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

test(`Doodle source preserves existing Editor gates without adding a drawing engine ${disclaimer}`, async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const editorSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const packageSource = await readFile('package.json', 'utf8');

  assert.match(editorSource, /testID={`editor-lock-badge-\$\{page\.lockStatus\}`}/);
  assert.match(editorSource, /testID="editor-loading"/);
  assert.match(editorSource, /testID={isRetrying \? 'editor-retrying' : 'editor-error'}/);
  assert.match(appSource, /doodleHistory={doodleHistory}/);
  const focusMarkers = ['editor-page-local-doodle-layer', 'doodle-fixed-pen', 'doodle-state-', 'doodle-provisional-overlay'];
  const positions = focusMarkers.map((marker) => toolSource.indexOf(marker));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.doesNotMatch(`${toolSource}\n${packageSource}`, /react-native-svg|@shopify\/react-native-skia/);
  assert.doesNotMatch(toolSource, /<Canvas|<Svg/);
});
