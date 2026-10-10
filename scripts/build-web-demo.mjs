// Builds the web demo into dist-web/ ready for a static host.
//
//   node scripts/build-web-demo.mjs                 served from the host root
//   node scripts/build-web-demo.mjs --base /repo    served from a subfolder
//   node scripts/build-web-demo.mjs --mode solo     single-device demo only
//
// The mode defaults to "demo": Group sharing when .env.local holds the
// Supabase URL and publishable key, the single-device demo otherwise.
// Nothing is uploaded; publishing dist-web/ is a separate, manual step.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const valueOf = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};

const base = valueOf('--base');
const mode = valueOf('--mode') ?? 'demo';
const outDir = 'dist-web';
const allowedModes = ['demo', 'solo', 'group-preview'];

if (!allowedModes.includes(mode)) {
  console.error(`--mode must be one of: ${allowedModes.join(', ')}`);
  process.exit(1);
}
if (base !== undefined && !/^\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(base)) {
  console.error('--base must look like /repo-name (leading slash, no trailing slash)');
  process.exit(1);
}

rmSync(outDir, { force: true, recursive: true });

const env = { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_7BAM_APP_MODE: mode };
if (base) env.SEVENBAM_WEB_BASE_URL = base;
else delete env.SEVENBAM_WEB_BASE_URL;

const result = spawnSync(
  `npx expo export --platform web --output-dir ${outDir} --clear`,
  { env, shell: true, stdio: 'inherit' },
);
if (result.status !== 0) process.exit(result.status ?? 1);

const indexPath = join(outDir, 'index.html');
if (!existsSync(indexPath)) {
  console.error('The export did not produce index.html.');
  process.exit(1);
}
// GitHub Pages: do not run Jekyll (it drops the _expo folder), and serve the
// app for unknown paths so an invite link with a query string still opens.
writeFileSync(join(outDir, '.nojekyll'), '');
copyFileSync(indexPath, join(outDir, '404.html'));

console.log(`\nBuilt ${outDir}/ (mode: ${mode}${base ? `, base: ${base}` : ''}).`);
