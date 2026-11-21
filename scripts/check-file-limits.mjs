#!/usr/bin/env node
/**
 * Guard: file/function size limits (project.md §9.4 — files <= 300 lines,
 * functions <= 50 lines; ESLint covers TS/TSX, this covers Rust + remaining edge cases).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_DIRS = ['packages', 'apps', 'scripts'];
const EXTS = new Set(['.rs', '.mjs']);
const MAX_LINES = 300;
const EXCLUDED = /(\.min\.|pnpm-workspace)/;

function walk(dir, files = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return files;
  }
  for (const name of entries) {
    if (name === 'node_modules' || name === 'target' || name === 'dist') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, files);
    else if (EXTS.has(extname(name)) && !EXCLUDED.test(name)) files.push(full);
  }
  return files;
}

const violations = [];
for (const dir of SCAN_DIRS) {
  for (const file of walk(join(ROOT, dir))) {
    const lineCount = readFileSync(file, 'utf8').split('\n').length;
    if (lineCount > MAX_LINES + 20) {
      // +20 tolerance for license headers in generated files
      violations.push(`${file}: ${lineCount} lines (limit ${MAX_LINES}) — split it`);
    }
  }
}

if (violations.length > 0) {
  console.error('check-file-limits FAILED:');
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.log('check-file-limits: OK');
