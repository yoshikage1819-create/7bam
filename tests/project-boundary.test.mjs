import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const legacyPaths = [
  'docs/README.md',
  'docs/mewri_chatgpt_handoff_current.md',
  'docs/mewri_requirements_definition_v0_3.md',
  'docs/mewri_decision_log.md',
  'docs/mewri_repository_contract_v0_4.md',
  'docs/mewri_v0_10_closed_shared_beta_foundation.md',
  'packages/data',
];

const pathExists = async (path) => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

test('current 7bam declares a legacy-project isolation boundary', async () => {
  const agentsSource = await readFile('AGENTS.md', 'utf8');
  const indexSource = await readFile('docs/INDEX.md', 'utf8');
  const productSource = await readFile(
    'docs/00-governance/product-scope-terms.md',
    'utf8',
  );
  const decisionSource = await readFile(
    'docs/00-governance/decisions-and-changes.md',
    'utf8',
  );

  assert.match(agentsSource, /現行Project \/ 旧Project隔離境界/);
  assert.match(agentsSource, /mewri-ship-beta.*旧Mewri Project専用/);
  assert.match(indexSource, /現行Project境界/);
  assert.match(
    productSource,
    /Mewri.*別の旧Project.*SUPERSEDED/,
  );
  assert.match(decisionSource, /DEC-021.*別Projectとして隔離/);
});

test('legacy Mewri structure is absent from the current repository', async () => {
  const results = await Promise.all(legacyPaths.map(pathExists));

  assert.deepEqual(results, legacyPaths.map(() => false));
});

test('current application sources do not depend on Mewri naming or packages', async () => {
  const sources = await Promise.all(
    [
      'App.tsx',
      'index.ts',
      'src/mocks/today.ts',
      'src/mocks/editor.ts',
      'src/mocks/doodle.ts',
      'src/mocks/group.ts',
      'src/mocks/reader.ts',
      'src/screens/TodayPrePostScreen.tsx',
      'src/screens/EditorLockScreen.tsx',
      'src/screens/DoodleTool.tsx',
      'src/screens/GroupScreen.tsx',
      'src/screens/ReaderScreen.tsx',
      'src/theme/tokens.ts',
      'package.json',
      'app.json',
    ].map((path) => readFile(path, 'utf8')),
  );
  const currentApplication = sources.join('\n');

  assert.doesNotMatch(
    currentApplication,
    /mewri|mewri-ship-beta|packages[\\/]data/i,
  );
});
