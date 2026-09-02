#!/usr/bin/env node
/**
 * Build every packagable browser target from the one codebase.
 *
 * Targets: Chrome (also serves Brave, Opera, Vivaldi), Edge, Firefox.
 * Run: `pnpm build:all`  (which also runs package-extension.mjs after this)
 */
import { execSync } from 'node:child_process';

const targets = ['chrome', 'firefox', 'edge'];

for (const target of targets) {
  console.log(`\n▶ Building ${target} …`);
  try {
    execSync(`wxt build -b ${target}`, { stdio: 'inherit' });
  } catch (err) {
    console.error(`✖ ${target} build failed`);
    process.exitCode = 1;
  }
}

console.log('\n✓ Builds done. Chromium build also works for Brave, Opera and Vivaldi.');
