// Builds the web demo into dist-web/ ready for a static host.
//
//   node scripts/build-web-demo.mjs                 served from the host root
//   node scripts/build-web-demo.mjs --base /repo    served from a subfolder
//   node scripts/build-web-demo.mjs --mode solo     single-device demo only
//   node scripts/build-web-demo.mjs --out .tmp/x   another output folder
//   node scripts/build-web-demo.mjs --allow-solo-fallback   accept a demo build
//                                                   without Group sharing
//
// The mode defaults to "demo": Group sharing when .env.local holds the
// Supabase URL and publishable key, the single-device demo otherwise.
// Nothing is uploaded; publishing dist-web/ is a separate, manual step.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const valueOf = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};

const base = valueOf('--base');
const mode = valueOf('--mode') ?? 'demo';
const outDir = valueOf('--out') ?? 'dist-web';
const allowedModes = ['demo', 'solo', 'group-preview'];

if (!allowedModes.includes(mode)) {
  console.error(`--mode must be one of: ${allowedModes.join(', ')}`);
  process.exit(1);
}
if (base !== undefined && !/^\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(base)) {
  console.error('--base must look like /repo-name (leading slash, no trailing slash)');
  process.exit(1);
}

// The "demo" mode only shares Groups when the Supabase settings are present.
// Without them the build silently becomes the single-device demo, so say so
// (names only, never the values) and stop unless that was asked for.
function definedInEnvFile() {
  const defined = new Set();
  if (!existsSync('.env.local')) return defined;
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const value = match[2].trim().replace(/^["']|["']$/g, '').trim();
    if (value.length > 0) defined.add(match[1]);
  }
  return defined;
}

if (mode === 'demo') {
  const fromFile = definedInEnvFile();
  const required = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];
  const missing = required.filter(
    (name) => !fromFile.has(name) && !(process.env[name] ?? '').trim(),
  );
  if (missing.length > 0) {
    console.warn(
      `Missing or empty in .env.local / the environment: ${missing.join(', ')}.\n` +
        'This build would be the single-device demo WITHOUT Group sharing.',
    );
    if (!args.includes('--allow-solo-fallback')) {
      console.error('Fix .env.local, or pass --allow-solo-fallback to build it anyway.');
      process.exit(1);
    }
    console.warn('Continuing because --allow-solo-fallback was passed.');
  }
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
