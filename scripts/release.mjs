/**
 * Release helper for chrome-slash-text.
 *
 *   pnpm release:patch   # bump patch (1.0.0 → 1.0.1)
 *   pnpm release:minor   # bump minor (1.0.0 → 1.1.0)
 *   pnpm release:major   # bump major (1.0.0 → 2.0.0)
 *   pnpm release 1.2.3   # set exact version
 *
 * Bumps:
 *   - package.json  version
 *   - pnpm-lock.yaml  top-level version field (if present)
 *   - src/version.ts  (source of truth for manifest/about panel)
 *
 * Then runs `pnpm build` (WXT production build) and `pnpm zip` so the
 * unpacked build (dist/chrome-mv3/) and the release zip (dist/*.zip) are
 * both ready after the bump.
 */
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const packageJsonPath = resolve(root, 'package.json');
const lockPath = resolve(root, 'pnpm-lock.yaml');
const versionTsPath = resolve(root, 'src/version.ts');

const arg = process.argv[2];

if (!arg) {
  console.error(
    'Usage: pnpm release -- <patch|minor|major|x.y.z>\n' +
      'Example: pnpm release:patch',
  );
  process.exit(1);
}

const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const BUMP_KINDS = new Set(['patch', 'minor', 'major']);

function parseVersion(text) {
  if (!SEMVER_RE.test(text)) throw new Error(`Invalid semver: ${text}`);
  const [major, minor, patch] = text.split('.').map(Number);
  return { major, minor, patch };
}

function formatVersion({ major, minor, patch }) {
  return `${major}.${minor}.${patch}`;
}

function nextVersion(current, mode) {
  const v = parseVersion(current);
  if (mode === 'patch') return formatVersion({ ...v, patch: v.patch + 1 });
  if (mode === 'minor') return formatVersion({ major: v.major, minor: v.minor + 1, patch: 0 });
  if (mode === 'major') return formatVersion({ major: v.major + 1, minor: 0, patch: 0 });
  if (SEMVER_RE.test(mode)) return mode;
  throw new Error(`Unsupported bump mode: ${mode}`);
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function main() {
  const pkg = await readJson(packageJsonPath);
  if (!pkg.version || typeof pkg.version !== 'string') {
    throw new Error('package.json is missing a string version field');
  }

  const current = pkg.version;
  const target = nextVersion(current, arg);

  if (current === target) {
    console.log(`Version already at ${target}; rebuilding…`);
  } else {
    // 1. package.json
    pkg.version = target;
    await writeFile(packageJsonPath, JSON.stringify(pkg, null, 2) + '\n');

    // 2. pnpm-lock.yaml — update the top-level "version:" line if present
    try {
      let lock = await readFile(lockPath, 'utf8');
      lock = lock.replace(/^(version:\s*['"]?)\S+(['"]?)$/m, `$1${target}$2`);
      await writeFile(lockPath, lock);
    } catch {
      // lock may not have a version field; that's fine
    }

    // 3. src/version.ts
    await writeFile(
      versionTsPath,
      `/** Single source of truth for the extension version inside source code. */\nexport const APP_VERSION = '${target}';\n`,
    );

    console.log(`Bumped version: ${current} → ${target}`);
  }

  // 4. Build + zip via WXT
  console.log('Building…');
  await run('pnpm', ['build'], { cwd: root });
  console.log('Zipping…');
  await run('pnpm', ['zip'], { cwd: root });

  // 5. Copy the zip into release/ for convenient archiving
  const { cp, mkdir } = await import('node:fs/promises');
  const { existsSync } = await import('node:fs');
  const { glob } = await import('node:fs/promises');

  const releaseDir = resolve(root, 'release');
  await mkdir(releaseDir, { recursive: true });

  const distDir = resolve(root, 'dist');
  // WXT names the zip like "slashtext-{version}-chrome.zip"
  const pattern = `slashtext-${target}-chrome.zip`;
  const zipSrc = resolve(distDir, pattern);

  if (existsSync(zipSrc)) {
    const dest = resolve(releaseDir, pattern);
    await cp(zipSrc, dest);
    console.log(`Release archive → release/${pattern}`);
  }

  console.log(`\nRelease ready: v${target}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
