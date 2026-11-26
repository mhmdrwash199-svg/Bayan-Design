#!/usr/bin/env node
/**
 * Guard: release packaging is intentionally enabled (user approved the EXE,
 * installer and auto-updater on 2026-11-26). This guard replaces the old
 * no-exe guard and verifies the release-critical configuration instead:
 * bundle active, NSIS target, updater artifacts + public key, icons present,
 * and no private signing key accidentally staged.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TAURI = join(ROOT, 'apps/desktop/src-tauri');
const failures = [];
const warnings = [];

const confPath = join(TAURI, 'tauri.conf.json');
if (!existsSync(confPath)) {
  failures.push('tauri.conf.json is missing');
} else {
  const conf = JSON.parse(readFileSync(confPath, 'utf8'));
  if (conf.bundle?.active !== true)
    failures.push('bundle.active must be true for the approved installer build');
  const targets = conf.bundle?.targets;
  if (!Array.isArray(targets) || !targets.includes('nsis'))
    failures.push('bundle.targets must include "nsis"');
  if (conf.bundle?.createUpdaterArtifacts !== true)
    failures.push('bundle.createUpdaterArtifacts must be true');
  if (conf.bundle?.windows?.nsis?.installMode !== 'currentUser') {
    failures.push('NSIS installMode must be "currentUser" (no admin/UAC requirement)');
  }
  if (!Array.isArray(conf.bundle?.icon) || conf.bundle.icon.length === 0) {
    failures.push('bundle.icon must list the generated icon set');
  } else {
    for (const rel of conf.bundle.icon) {
      if (!existsSync(join(TAURI, rel)))
        failures.push(`icon missing: ${rel} — run "pnpm --filter @bayan/desktop tauri icon"`);
    }
  }
  const updater = conf.plugins?.updater;
  if (!updater?.pubkey || String(updater.pubkey).length < 40)
    failures.push('plugins.updater.pubkey is missing (updates would be unverifiable)');
  const endpoints = updater?.endpoints;
  if (!Array.isArray(endpoints) || endpoints.length === 0)
    failures.push('plugins.updater.endpoints is empty');
  if (JSON.stringify(endpoints ?? []).includes('OWNER/REPO')) {
    warnings.push(
      'updater endpoint still contains OWNER/REPO — set the GitHub repository before publishing updates',
    );
  }
  for (const endpoint of endpoints ?? []) {
    if (
      typeof endpoint !== 'string' ||
      !/^https:\/\//.test(endpoint) ||
      !endpoint.endsWith('/latest.json')
    ) {
      failures.push(
        `updater endpoint must be HTTPS and end with /latest.json: ${String(endpoint)}`,
      );
    }
  }
  if (!conf.build?.beforeBuildCommand)
    failures.push('build.beforeBuildCommand must build the frontend');

  // A release's version is compared by the updater; drift between manifests
  // ships an EXE whose displayed version differs from latest.json.
  const versions = new Map();
  versions.set('tauri.conf.json', conf.version);
  for (const relative of ['package.json', 'apps/desktop/package.json']) {
    const path = join(ROOT, relative);
    if (existsSync(path)) versions.set(relative, JSON.parse(readFileSync(path, 'utf8')).version);
  }
  const cargoToml = readFileSync(join(TAURI, 'Cargo.toml'), 'utf8');
  const cargoVersion = cargoToml.match(/\[package\][\s\S]*?\nversion = "([^"]+)"/)?.[1];
  versions.set('Cargo.toml', cargoVersion);
  const distinct = new Set(versions.values());
  if (distinct.size > 1) {
    failures.push(
      `version mismatch — run "pnpm version:bump <version>": ${[...versions.entries()]
        .map(([file, value]) => `${file}=${String(value)}`)
        .join(', ')}`,
    );
  }
}

// The updater private key must never be tracked by git.
const tracked = spawnSync('git', ['ls-files', '.tauri-keys'], { cwd: ROOT, encoding: 'utf8' });
if (tracked.status === 0 && (tracked.stdout ?? '').trim().length > 0) {
  failures.push(
    '.tauri-keys is tracked by git — remove the private signing key from the repository',
  );
}

for (const warning of warnings) console.warn(`guard-release WARNING: ${warning}`);
if (failures.length > 0) {
  console.error('guard-release FAILED:');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(
  'guard-release: OK (bundle active, NSIS currentUser, updater artifacts, icons, versions aligned)',
);
