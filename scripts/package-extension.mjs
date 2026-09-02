/**
 * Packages each built browser target into a store-ready ZIP.
 * Creates dist-zip/{name}-{browser}-{version}.zip with a SHA-256 sidecar.
 *
 * Expects WXT output dirs: dist/chrome-mv3, dist/edge-mv3, dist/firefox-mv2.
 * Run after `pnpm build:all` (or individually after per-browser builds).
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const distZip = resolve(root, 'dist-zip');

// Maps WXT output dir names → clean browser names used in zip filenames.
const BROWSER_TARGETS = [
  { dir: 'chrome-mv3', name: 'chrome' },
  { dir: 'edge-mv3', name: 'edge' },
  { dir: 'firefox-mv2', name: 'firefox' },
];

async function main() {
  const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  const version = pkg.version;

  await mkdir(distZip, { recursive: true });
  console.log(`\n▶ Packaging slashtext v${version}`);

  for (const { dir, name } of BROWSER_TARGETS) {
    const srcDir = resolve(dist, dir);
    if (!existsSync(srcDir)) {
      console.warn(`  ⚠ dist/${dir}/ not found — skipping ${name} (run build first)`);
      continue;
    }

    const zipName = `slashtext-${name}-${version}.zip`;
    const zipPath = resolve(distZip, zipName);

    await rm(zipPath, { force: true });
    await run('zip', ['-r', '-9', zipPath, '.'], { cwd: srcDir });

    const hash = createHash('sha256').update(await readFile(zipPath)).digest('hex');
    await writeFile(resolve(distZip, `${zipName}.sha256.txt`), `${hash}  ${zipName}\n`);

    console.log(`  ✓ dist-zip/${zipName}`);
  }

  console.log('\n✅ Packaging complete.\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
