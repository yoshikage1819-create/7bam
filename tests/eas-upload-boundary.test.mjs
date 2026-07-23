import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const protectedExclusions = [
  '/artifacts/7bam-project-guide.html',
  '/data/gpt-5.6-benchmarks.csv',
  '/data/gpt-5.6-source-index.csv',
  '/docs/gpt-5.6-benchmark-report.md',
  '/docs/gpt-5.6-routing-policy.md',
];

const protectedSectionLabel =
  '# EAS upload boundary: protected concurrent-work files';

function normalizeLineEndings(value) {
  return value.replace(/\r\n?/g, '\n');
}

test('.easignore preserves the complete Git boundary and exact protected exclusions', async () => {
  const [gitignoreSource, easignoreSource] = await Promise.all([
    readFile(new URL('../.gitignore', import.meta.url), 'utf8'),
    readFile(new URL('../.easignore', import.meta.url), 'utf8'),
  ]);
  const gitignore = normalizeLineEndings(gitignoreSource);
  const easignore = normalizeLineEndings(easignoreSource);

  assert.ok(
    easignore.startsWith(gitignore),
    '.easignore must begin with the complete current .gitignore content',
  );

  const easignoreLines = easignore.split('\n');
  for (const exclusion of protectedExclusions) {
    assert.equal(
      easignoreLines.filter((line) => line === exclusion).length,
      1,
      `${exclusion} must appear exactly once as its own line`,
    );
  }

  const expectedProtectedSection = [
    '',
    protectedSectionLabel,
    ...protectedExclusions,
    '',
  ].join('\n');
  assert.equal(
    easignore.slice(gitignore.length),
    expectedProtectedSection,
    'the protected section must contain only the exact root-anchored exclusions',
  );
});
