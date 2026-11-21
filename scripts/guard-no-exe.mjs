#!/usr/bin/env node
/**
 * Guard: `.exe` must never be built or bundled until the user explicitly approves
 * (agent.md §3, ERR-004). Verifies `bundle.active` is false in tauri.conf.json and
 * that no packaging scripts exist in package.json files.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

// 1. tauri.conf.json must have bundle.active === false
const tauriConfPath = join(ROOT, 'apps/desktop/src-tauri/tauri.conf.json');
if (existsSync(tauriConfPath)) {
  const conf = JSON.parse(readFileSync(tauriConfPath, 'utf8'));
  if (conf.bundle?.active !== false) {
    failures.push('apps/desktop/src-tauri/tauri.conf.json: bundle.active must be false (no exe/installer until user approves).');
  }
}

// 2. No packaging scripts anywhere
const pkgFiles = [join(ROOT, 'package.json'), join(ROOT, 'apps/desktop/package.json')];
for (const p of pkgFiles) {
  if (!existsSync(p)) continue;
  const pkg = JSON.parse(readFileSync(p, 'utf8'));
  for (const [script, cmd] of Object.entries(pkg.scripts ?? {})) {
    const normalized = String(cmd).toLowerCase();
    if (/tauri\s+build|build:exe|nsis|msi|\.exe/.test(normalized)) {
      failures.push(`${p}: script "${script}" would package an exe ("${cmd}") — forbidden (ERR-004).`);
    }
  }
}

if (failures.length > 0) {
  console.error('guard-no-exe FAILED:');
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log('guard-no-exe: OK (bundle.active=false, no packaging scripts)');
