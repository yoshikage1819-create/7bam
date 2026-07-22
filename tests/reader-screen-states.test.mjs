import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readReaderSources = async () => {
  const [mockSource, screenSource] = await Promise.all([
    readFile('src/mocks/reader.ts', 'utf8'),
    readFile('src/screens/ReaderScreen.tsx', 'utf8'),
  ]);

  return { mockSource, screenSource };
};

test('Reader source structure exposes loading, ready, error, and retrying without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const { mockSource, screenSource } = await readReaderSources();

  assert.match(mockSource, /'loading'\s*\|\s*'ready'\s*\|\s*'error'\s*\|\s*'retrying'/);
  assert.match(mockSource, /initialPresentationState: 'ready'/);
  assert.match(screenSource, /presentationState === 'loading'/);
  assert.match(screenSource, /presentationState === 'error'/);
  assert.match(screenSource, /presentationState === 'retrying'/);
  assert.match(screenSource, /const isReady = presentationState === 'ready'/);
});

test('Reader source structure lets only ready reach pages and controls without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const { screenSource } = await readReaderSources();
  const readyContentSource = screenSource.slice(
    screenSource.indexOf('{isReady ? ('),
    screenSource.indexOf('      </ScrollView>'),
  );
  const nonReadySource = screenSource.slice(
    screenSource.indexOf("{presentationState === 'loading'"),
    screenSource.indexOf('{isReady ? ('),
  );

  assert.match(
    screenSource,
    /const hasReadyReadablePages = isReady && hasReadablePages/,
  );
  assert.match(readyContentSource, /reader-photo-placeholder/);
  assert.match(readyContentSource, /reader-page-controls/);
  assert.doesNotMatch(nonReadySource, /reader-photo-placeholder|reader-page-controls/);
});

test('Reader source structure connects accessible Retry and disables retrying without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const { mockSource, screenSource } = await readReaderSources();

  assert.match(screenSource, /onRetry\?: \(\) => void/);
  assert.match(screenSource, /<ReaderErrorState onRetry={onRetry} \/>/);
  assert.match(screenSource, /testID="reader-retry"/);
  assert.match(screenSource, /accessibilityRole="button"[\s\S]*onPress={onRetry}/);
  assert.match(screenSource, /minHeight: 44/);
  assert.match(screenSource, /testID="reader-retry-disabled"/);
  assert.match(screenSource, /accessibilityState={{ disabled: true }}/);
  assert.match(screenSource, /disabled/);
  assert.match(mockSource, /ページやデータは変更されていません/);
});

test('Reader source structure keeps completed-only and Back boundaries without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const { screenSource } = await readReaderSources();
  const headerSource = screenSource.slice(
    screenSource.indexOf('<View style={styles.fixedHeader}>'),
    screenSource.indexOf('<ScrollView'),
  );

  assert.match(screenSource, /const isCompleted = zine\.status === 'completed'/);
  assert.match(headerSource, /testID="reader-back"/);
  assert.match(headerSource, /onPress={onBack}/);
});

test('Reader source structure adds no timer, network, or unresolved features without guaranteeing render, tap, timer, or Screen Reader behavior', async () => {
  const { mockSource, screenSource } = await readReaderSources();

  assert.doesNotMatch(`${mockSource}\n${screenSource}`, /setTimeout|fetch\(|Supabase|Server/i);
  assert.doesNotMatch(
    `${mockSource}\n${screenSource}`,
    /Video|video|Public|public|END|Page number|pageNumber/i,
  );
});
