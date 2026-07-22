import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readSource = (path) => readFile(path, 'utf8');

test('Group local mock has loading, ready, error, and retrying screen structure; source inspection does not guarantee render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/GroupScreen.tsx');
  const mockSource = await readSource('src/mocks/group.ts');

  assert.match(mockSource, /'loading' \| 'ready' \| 'error' \| 'retrying'/);
  assert.match(screenSource, /status === 'loading'/);
  assert.match(screenSource, /status === 'error'/);
  assert.match(screenSource, /status === 'retrying'/);
  assert.match(screenSource, /testID="group-loading"/);
  assert.match(screenSource, /testID="group-error"/);
  assert.match(screenSource, /testID="group-retrying"/);
  assert.match(mockSource, /initialScreenStatus: 'ready'/);
  assert.match(screenSource, /status = groupMock\.initialScreenStatus/);
});

test('Group non-ready states hide private overview content and error avoids private Group detail; source inspection does not guarantee render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/GroupScreen.tsx');
  const mockSource = await readSource('src/mocks/group.ts');
  const stateSource = screenSource.slice(
    screenSource.indexOf('export function GroupScreen'),
    screenSource.indexOf('function GroupLoadingState'),
  );
  const errorSource = screenSource.slice(
    screenSource.indexOf('function GroupErrorState'),
    screenSource.indexOf('function GroupRetryingState'),
  );

  assert.match(stateSource, /if \(status === 'loading'\)[\s\S]*return <GroupLoadingState \/>/);
  assert.match(stateSource, /if \(status === 'error'\)[\s\S]*return <GroupErrorState onRetry=\{onRetry\} \/>/);
  assert.match(stateSource, /if \(status === 'retrying'\)[\s\S]*return <GroupRetryingState \/>/);
  assert.doesNotMatch(errorSource, /groupMock\.name|members|photoPosts|zines|groupColor/);
  assert.match(mockSource, /保存済みのデータは変更されていません/);
});

test('Group Retry callback is accessible and retrying disables Retry; source inspection does not guarantee render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/GroupScreen.tsx');
  const errorSource = screenSource.slice(
    screenSource.indexOf('function GroupErrorState'),
    screenSource.indexOf('function GroupRetryingState'),
  );
  const retryingSource = screenSource.slice(
    screenSource.indexOf('function GroupRetryingState'),
    screenSource.indexOf('function StateContainer'),
  );

  assert.match(errorSource, /accessibilityRole="alert"/);
  assert.match(errorSource, /accessibilityHint=\{error\.retryAccessibilityHint\}[\s\S]*accessibilityLabel=\{error\.retryAccessibilityLabel\}[\s\S]*accessibilityRole="button"[\s\S]*onPress=\{onRetry\}/);
  assert.match(screenSource, /retryAction: \{[\s\S]*minHeight: 48/);
  assert.match(retryingSource, /accessibilityRole="progressbar"/);
  assert.match(retryingSource, /accessibilityState=\{\{ disabled: true \}\}/);
  assert.match(retryingSource, /disabled/);
  assert.doesNotMatch(retryingSource, /onPress/);
});

test('Group progress local mock distinguishes empty, partial, and complete with text instead of color only; source inspection does not guarantee render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/GroupScreen.tsx');
  const mockSource = await readSource('src/mocks/group.ts');

  assert.match(mockSource, /'empty' \| 'partial' \| 'complete'/);
  assert.match(mockSource, /empty: \{[\s\S]*まだTheme Postがない/);
  assert.match(mockSource, /partial: \{[\s\S]*Theme Postがそろいつつあります/);
  assert.match(mockSource, /complete: \{[\s\S]*全員のTheme Postがそろいました/);
  assert.match(mockSource, /empty: \{[\s\S]*MemberやGroupの状態を示すものではありません/);
  assert.match(screenSource, /progress\.stateLabel/);
  assert.match(screenSource, /progress\.summary/);
  assert.match(screenSource, /progress\.description/);
});

test('Group progress avoids ranking or Member evaluation language and keeps completed-only Reader boundary; source inspection does not guarantee render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/GroupScreen.tsx');
  const mockSource = await readSource('src/mocks/group.ts');
  const zineSource = screenSource.slice(
    screenSource.indexOf('function ZineRow'),
    screenSource.indexOf('const { color, radius, space, type }'),
  );

  assert.doesNotMatch(`${mockSource}\n${screenSource}`, /ranking|rank|ランキング|人気|貢献度|Member評価|順位/i);
  assert.match(zineSource, /const isCompleted = zine\.status === 'completed'/);
  assert.match(zineSource, /disabled=\{!isCompleted\}/);
  assert.match(zineSource, /onPress=\{isCompleted \? onOpenCompletedZine : undefined\}/);
  assert.match(zineSource, /accessibilityState=\{\{ disabled: !isCompleted \}\}/);
});

test('Group state accessibility uses safe areas, live announcements, and 48px Retry targets; source inspection does not guarantee render, tap, timer, or Screen Reader behavior', async () => {
  const screenSource = await readSource('src/screens/GroupScreen.tsx');

  assert.match(screenSource, /SafeAreaView/);
  assert.match(screenSource, /accessibilityLiveRegion="polite"/);
  assert.match(screenSource, /accessibilityRole="progressbar"/);
  assert.match(screenSource, /accessibilityRole="alert"/);
  assert.match(screenSource, /minHeight: 48/);
  assert.ok(screenSource.indexOf('group-overview-heading') < screenSource.indexOf('group-members'));
  assert.ok(screenSource.indexOf('group-members') < screenSource.indexOf('group-progress'));
});
