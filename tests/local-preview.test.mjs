import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  localPreviewScreens,
  matchReaderPreviewState,
  matchTodayPreviewState,
  readerPreviewStateIds,
  resolveReaderPreviewState,
  screenStatusPreviewStateIds,
  todayPreviewStateIds,
  todayPreviewStates,
} from '../src/mocks/preview.ts';

test('every local mock screen except the internal cutout prototype is reachable from the preview switcher', () => {
  assert.deepEqual(
    localPreviewScreens.map(({ id }) => id),
    ['today', 'group', 'editor', 'reader'],
  );
});

test('each Today preview state is distinct and round-trips through its matcher', () => {
  for (const id of todayPreviewStateIds) {
    assert.equal(matchTodayPreviewState(todayPreviewStates[id]), id);
  }
  assert.equal(todayPreviewStates.post.ownThemePostStatus, 'completed');
  assert.equal(todayPreviewStates['pre-post'].ownThemePostStatus, 'none');
  assert.equal(
    matchTodayPreviewState({
      ...todayPreviewStates.post,
      themeStatus: 'error',
    }),
    undefined,
  );
});

test('Group, Editor, and Reader previews can leave retrying without a timer', () => {
  assert.deepEqual(
    [...screenStatusPreviewStateIds],
    ['loading', 'ready', 'error', 'retrying'],
  );
  assert.deepEqual(resolveReaderPreviewState('ready'), {
    presentationState: 'ready',
    zine: 'completed',
  });
  assert.equal(
    matchReaderPreviewState({ presentationState: 'retrying', zine: 'completed' }),
    'retrying',
  );
});

test('Reader preview states round-trip and keep a non-completed ZINE fail-closed fixture', () => {
  for (const id of readerPreviewStateIds) {
    assert.equal(matchReaderPreviewState(resolveReaderPreviewState(id)), id);
  }
  assert.deepEqual(resolveReaderPreviewState('not-completed'), {
    presentationState: 'ready',
    zine: 'not-completed',
  });
});

test('preview switcher source is wired for every screen and marked as development-only without guaranteeing render, tap, or Screen Reader behavior', async () => {
  const [appSource, switcherSource, mockSource] = await Promise.all([
    readFile('App.tsx', 'utf8'),
    readFile('src/screens/LocalPreviewSwitcher.tsx', 'utf8'),
    readFile('src/mocks/preview.ts', 'utf8'),
  ]);

  assert.match(appSource, /<LocalPreviewSwitcher[\s\S]*onSelectScreen={handleSelectPreviewScreen}/);
  assert.match(appSource, /handleSelectPreviewState = handleSelectReaderPreviewState/);
  assert.match(appSource, /handleSelectPreviewState = handleSelectGroupPreviewState/);
  assert.match(appSource, /handleSelectPreviewState = handleSelectEditorPreviewState/);
  assert.match(appSource, /handleSelectPreviewState = handleSelectTodayPreviewState/);
  assert.match(mockSource, /製品UIではありません/);
  assert.match(switcherSource, /borderStyle: 'dashed'/);
  assert.match(switcherSource, /accessibilityRole="button"/);
  assert.match(switcherSource, /accessibilityState={{ selected }}/);
  assert.match(switcherSource, /minHeight: 44/);
  assert.doesNotMatch(
    `${switcherSource}\n${mockSource}`,
    /Supabase|fetch\(|Public|Video|expo-router|react-navigation/i,
  );
});
