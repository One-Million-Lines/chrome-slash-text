/**
 * Creates a release zip of dist/chrome-mv3/ via WXT and copies the result
 * into release/ for archiving.
 *
 *   pnpm zip              # builds zip, copies to release/
 *   pnpm zip -- --out slashtext-beta.zip   # custom name
 *
 * Run `pnpm build` first.
 */
import { execFile } from 'node:child_process';
import { cp, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

const run = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(root, 'dist');
const releaseDir = resolve(root, 'release');

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const customName = outIdx >= 0 ? args[outIdx + 1] : undefined;

if (!existsSync(distDir)) {
  console.error('dist/ not found — run `pnpm build` first.');
  process.exit(1);
}

// Let WXT generate the zip.
await run('pnpm', ['exec', 'wxt', 'zip'], { cwd: root });

// Find the generated zip (WXT names it slashtext-{version}-chrome.zip inside dist/).
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const version = pkg.version ?? '0.0.0';
const defaultZip = `slashtext-${version}-chrome.zip`;
const wxtZip = resolve(distDir, defaultZip);

if (!existsSync(wxtZip)) {
  console.log('WXT zip created; skipping copy to release/ (zip path not found at expected location).');
  process.exit(0);
}

await mkdir(releaseDir, { recursive: true });
const outName = customName ?? defaultZip;
if (!/^[A-Za-z0-9._-]+\.zip$/.test(outName)) {
  console.error('Invalid zip file name. Use a simple *.zip name with no path separators.');
  process.exit(1);
}
const dest = resolve(releaseDir, outName);
await cp(wxtZip, dest);
console.log(`release archive → release/${outName}`);
