import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readSource = (path) => readFile(path, 'utf8');

test('Editor screen state source structure covers loading, ready, error, and retrying without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const mockSource = await readSource('src/mocks/editor.ts');
  const screenSource = await readSource('src/screens/EditorLockScreen.tsx');

  assert.match(mockSource, /'loading' \| 'ready' \| 'error' \| 'retrying'/);
  assert.match(screenSource, /screenStatus === 'loading'/);
  assert.match(screenSource, /screenStatus === 'error' \|\| screenStatus === 'retrying'/);
  assert.match(screenSource, /screenStatus = editorScreenStateMock\.initialStatus/);
  assert.match(screenSource, /function EditorLoadingState/);
  assert.match(screenSource, /function EditorErrorState/);
});

test('Editor non-ready source branches fail closed without Page, member, or lock content and without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/EditorLockScreen.tsx');
  const loadingSource = screenSource.slice(
    screenSource.indexOf('function EditorLoadingState'),
    screenSource.indexOf('function EditorErrorState'),
  );
  const errorSource = screenSource.slice(
    screenSource.indexOf('function EditorErrorState'),
    screenSource.indexOf('function LockBadge'),
  );

  for (const source of [loadingSource, errorSource]) {
    assert.doesNotMatch(source, /editorMock|currentPage|page\.memberName|LockBadge|lock token|stack trace|internal ID/i);
  }
  assert.doesNotMatch(errorSource, /saved|save succeeded|保存済み/i);
});

test('Editor retry source uses an accessible callback and disables retrying without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/EditorLockScreen.tsx');
  const errorSource = screenSource.slice(
    screenSource.indexOf('function EditorErrorState'),
    screenSource.indexOf('function LockBadge'),
  );

  assert.match(errorSource, /accessibilityHint={error\.retryAccessibilityHint}/);
  assert.match(errorSource, /accessibilityLabel={error\.retryAccessibilityLabel}/);
  assert.match(errorSource, /accessibilityRole="button"/);
  assert.match(errorSource, /onPress={onRetry}/);
  assert.match(errorSource, /disabled={isRetrying}/);
  assert.match(errorSource, /accessibilityState={{ disabled: isRetrying }}/);
  assert.match(screenSource, /minHeight: 48/);
});

test('Editor ready source preserves all five page-lock states and permanent completed read-only behavior without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const mockSource = await readSource('src/mocks/editor.ts');
  const screenSource = await readSource('src/screens/EditorLockScreen.tsx');

  assert.match(mockSource, /'free'[\s\S]*'mine'[\s\S]*'other'[\s\S]*'expired'[\s\S]*'completed'/);
  assert.match(screenSource, /testID={`editor-lock-badge-\$\{page\.lockStatus\}`}/);
  assert.match(mockSource, /permanently locked/);
  assert.match(mockSource, /read-only/);
  assert.doesNotMatch(`${mockSource}\n${screenSource}`, /Pressable[\s\S]*save\(|heartbeat|lease|revision|Server mutation/i);
});

test('Editor state source includes accessible progress, alert, focus order, safe area, and dynamic type structures without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/EditorLockScreen.tsx');
  const markers = ['editor-lock-heading', 'editor-current-page', 'editor-page-list'];
  const positions = markers.map((marker) => screenSource.indexOf(marker));

  assert.match(screenSource, /SafeAreaView/);
  assert.match(screenSource, /accessibilityRole="progressbar"/);
  assert.match(screenSource, /accessibilityRole={isRetrying \? 'progressbar' : 'alert'}/);
  assert.match(screenSource, /accessibilityLiveRegion="polite"/);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});
