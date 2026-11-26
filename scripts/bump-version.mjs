#!/usr/bin/env node
/**
 * Bump the release version everywhere it is compiled or displayed:
 * root package.json, desktop package.json, tauri.conf.json, the Tauri
 * Cargo.toml and Cargo.lock. All copies must stay identical; guard-release
 * fails when they drift, and the updater compares the Tauri config version.
 *
 * Usage: pnpm version:bump 1.0.1
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2).filter((arg) => arg !== '--');

if (args.length !== 1 || !/^\d+\.\d+\.\d+$/.test(args[0])) {
  console.error('Usage: pnpm version:bump <MAJOR.MINOR.PATCH>');
  process.exit(1);
}
const version = args[0];

function updateJson(relative) {
  const path = join(ROOT, relative);
  const data = JSON.parse(readFileSync(path, 'utf8'));
  data.version = version;
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

function updateText(relative, pattern, replacement) {
  const path = join(ROOT, relative);
  const before = readFileSync(path, 'utf8');
  const after = before.replace(pattern, replacement);
  if (after === before) {
    throw new Error(`could not update version in ${relative}`);
  }
  writeFileSync(path, after);
}

updateJson('package.json');
updateJson('apps/desktop/package.json');
updateJson('apps/desktop/src-tauri/tauri.conf.json');

// Restrict to the [package] section so dependency versions are untouched.
updateText(
  'apps/desktop/src-tauri/Cargo.toml',
  /(\[package\][\s\S]*?\nversion = ")[^"]+(")/,
  `$1${version}$2`,
);

// Cargo rewrites this anyway, but keeping it in sync avoids a dirty tree.
updateText(
  'apps/desktop/src-tauri/Cargo.lock',
  /(name = "bayan-desktop"\nversion = ")[^"]+(")/,
  `$1${version}$2`,
);

console.log(`Version bumped to ${version}.`);
console.log('Next: pnpm verify, then pnpm release:build (with signing env vars).');
