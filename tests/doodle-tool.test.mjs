import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const disclaimer =
  'without guaranteeing render, tap, freehand drawing, Undo history, timer, or Screen Reader behavior';

test(`Doodle source keeps a Page-local layer and fixed pen only ${disclaimer}`, async () => {
  const editorSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/doodle.ts', 'utf8');

  assert.ok(
    editorSource.indexOf('editor-current-page') <
      editorSource.indexOf('<DoodleTool'),
  );
  assert.match(toolSource, /testID="editor-page-local-doodle-layer"/);
  assert.match(toolSource, /testID="doodle-provisional-overlay"/);
  assert.match(mockSource, /fixedPen:/);
  assert.match(toolSource, /One beta pen/);
  assert.doesNotMatch(
    `${toolSource}\n${mockSource}`,
    /brush|palette|eraser|stroke selection/i,
  );
  assert.doesNotMatch(`${toolSource}\n${mockSource}`, /DoodleAsset|DoodlePlacement/);
});

test(`Doodle source connects Undo, Redo, and undoable layer clear locally ${disclaimer}`, async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/doodle.ts', 'utf8');

  assert.match(toolSource, /testID="doodle-undo"/);
  assert.match(toolSource, /testID="doodle-redo"/);
  assert.match(toolSource, /testID="doodle-clear-layer"/);
  assert.match(toolSource, /onPress={canUndo \? onUndo : undefined}/);
  assert.match(toolSource, /onPress={canRedo \? onRedo : undefined}/);
  assert.match(toolSource, /onPress={canClear \? onClearLayer : undefined}/);
  assert.match(mockSource, /\{ kind: 'clear'; strokes:/);
  assert.match(appSource, /const handleDoodleClearLayer/);
  assert.match(appSource, /kind: 'clear'/);
  assert.match(appSource, /historyEntry\.strokes/);
  assert.match(appSource, /const handleDoodleUndo/);
  assert.match(appSource, /const handleDoodleRedo/);
});

test(`Doodle source fails closed outside ready mine lock and while saving ${disclaimer}`, async () => {
  const editorSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/doodle.ts', 'utf8');

  assert.match(toolSource, /const canEdit = lockStatus === 'mine' && presentationState !== 'read-only'/);
  assert.match(mockSource, /EditorLockStatus \| 'unknown'/);
  assert.match(mockSource, /completed: 'Completed ZINE is permanently locked and read-only.'/);
  assert.match(mockSource, /unknown: 'The Page lock cannot be confirmed. Doodle is read-only.'/);
  assert.match(toolSource, /const isSaving = state === 'saving'/);
  assert.match(toolSource, /disabled={!canUndo}/);
  assert.match(toolSource, /disabled={!canRedo}/);
  assert.match(toolSource, /disabled={!canClear}/);
  assert.ok(
    editorSource.indexOf("screenStatus === 'loading'") <
      editorSource.indexOf('<DoodleTool'),
  );
  assert.ok(
    editorSource.indexOf("screenStatus === 'error'") <
      editorSource.indexOf('<DoodleTool'),
  );
});

test(`Doodle source exposes accessible failed Retry and Discard as local states ${disclaimer}`, async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const mockSource = await readFile('src/mocks/doodle.ts', 'utf8');

  assert.match(mockSource, /Page data has not changed/);
  assert.match(mockSource, /does not contact a Server or report success/);
  assert.match(toolSource, /accessibilityRole="alert"/);
  assert.match(toolSource, /testID="doodle-retry"/);
  assert.match(toolSource, /testID="doodle-discard"/);
  assert.match(toolSource, /accessibilityRole="button"/);
  assert.match(toolSource, /minHeight: 48/);
  assert.match(appSource, /const handleDoodleRetry/);
  assert.match(appSource, /setDoodleState\('saving'\)/);
  assert.match(appSource, /const handleDoodleDiscardFailure/);
  assert.doesNotMatch(appSource, /handleDoodle[\s\S]*setTimeout|fetch\(|Supabase/);
});

test(`Doodle source preserves existing Editor state gates without adding a drawing engine ${disclaimer}`, async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  const editorSource = await readFile('src/screens/EditorLockScreen.tsx', 'utf8');
  const toolSource = await readFile('src/screens/DoodleTool.tsx', 'utf8');
  const packageSource = await readFile('package.json', 'utf8');

  assert.match(editorSource, /testID={`editor-lock-badge-\$\{page\.lockStatus\}`}/);
  assert.match(editorSource, /testID="editor-loading"/);
  assert.match(editorSource, /testID={isRetrying \? 'editor-retrying' : 'editor-error'}/);
  assert.match(appSource, /doodleState={doodleState}/);
  assert.match(appSource, /doodleLayer={doodleLayer}/);
  const focusMarkers = [
    'editor-page-local-doodle-layer',
    'doodle-fixed-pen',
    'doodle-state-',
    'doodle-provisional-overlay',
    'doodle-controls',
  ];
  const focusPositions = focusMarkers.map((marker) => toolSource.indexOf(marker));
  assert.ok(focusPositions.every((position) => position >= 0));
  assert.deepEqual(focusPositions, [...focusPositions].sort((a, b) => a - b));
  assert.doesNotMatch(`${toolSource}\n${packageSource}`, /react-native-svg|@shopify\/react-native-skia/);
  assert.doesNotMatch(toolSource, /<Canvas|<Svg/);
});
