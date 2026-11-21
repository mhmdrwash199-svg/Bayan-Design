#!/usr/bin/env node
/**
 * Rust quality gate runner (project.md §11.3): clippy -D warnings, fmt check, test.
 * cargo-deny runs when installed (`cargo deny check`); otherwise reported as SKIPPED
 * with install instructions (never silently).
 * Auto-locates cargo (rustup default install path) when not on PATH.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TAURI_DIR = join(ROOT, 'apps/desktop/src-tauri');
const CORE_DIR = join(ROOT, 'apps/desktop/src-tauri/crates/bayan-core');

function findCargo() {
  const candidates = [
    'cargo',
    join(homedir(), '.cargo', 'bin', 'cargo.exe'),
    'C:\\Users\\Ali Mohamed\\.cargo\\bin\\cargo.exe',
  ];
  for (const c of candidates) {
    // absolute Windows paths contain spaces (user dir) — quote when shelling out
    const quoted = /\s/.test(c) ? `"${c}"` : c;
    const r = spawnSync(quoted, ['--version'], { shell: true, encoding: 'utf8' });
    if (r.status === 0 && (r.stdout ?? '').includes('cargo')) return quoted;
  }
  return null;
}

const cargo = findCargo();
if (!cargo) {
  console.error('rust-check FAILED: cargo not found. Install Rust via https://rustup.rs');
  process.exit(1);
}

function run(args, cwd) {
  console.log(`> cargo ${args.join(' ')}  (cwd: ${cwd})`);
  const r = spawnSync(cargo, args, { cwd, encoding: 'utf8', shell: true, stdio: 'pipe' });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  const tail = out.split('\n').slice(-40).join('\n');
  if (r.status !== 0) {
    console.error(tail);
    return false;
  }
  console.log(tail.trim().split('\n').slice(-3).join('\n'));
  return true;
}

const dirs = [TAURI_DIR].filter((d) => existsSync(d));
let ok = true;
for (const dir of dirs) {
  ok = run(['fmt', '--all', '--check'], dir) && ok;
  ok = run(['clippy', '--workspace', '--all-targets', '--', '-D', 'warnings'], dir) && ok;
  ok = run(['test', '--workspace'], dir) && ok;
}

// cargo-deny: license/advisory gate. SKIPPED must be visible, not silent (agent.md honesty rule).
const deny = spawnSync(cargo, ['deny', '--version'], { encoding: 'utf8', shell: true });
if (deny.status === 0) {
  for (const dir of dirs) ok = run(['deny', 'check'], dir) && ok;
} else {
  console.warn('cargo-deny not installed — SKIPPED. Install with: cargo install cargo-deny');
}

if (!ok) {
  console.error('rust-check FAILED');
  process.exit(1);
}
console.log('rust-check: OK');
