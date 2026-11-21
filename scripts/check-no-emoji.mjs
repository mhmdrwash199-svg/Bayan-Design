#!/usr/bin/env node
/**
 * Guard: no emoji / unicode-symbol icons in UI code (project.md §12, design.md §4).
 * Scans .ts/.tsx/.css source for emoji and symbol ranges used as icons.
 * ASCII text, Arabic text and legitimate math operators are allowed.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_DIRS = ['packages', 'apps'];
const EXTS = new Set(['.ts', '.tsx', '.css', '.html']);

/** Unicode ranges that must never appear in UI source (design.md §4, §10). */
const FORBIDDEN_RANGES = [
  [0x2190, 0x21ff], // Arrows (→ etc.)
  [0x2300, 0x23ff], // Misc Technical
  [0x2460, 0x24ff], // Enclosed Alphanumerics
  [0x2500, 0x25ff], // Box Drawing / Geometric Shapes (■ ▶ etc.)
  [0x2600, 0x26ff], // Misc Symbols (★ etc.)
  [0x2700, 0x27bf], // Dingbats (✕ etc.)
  [0x2b00, 0x2bff], // Misc Symbols and Arrows
  [0xfe00, 0xfe0f], // Variation selectors
  [0x1f000, 0x1f9ff], // Emoji plane
  [0x1fa00, 0x1faff],
];

function findChar(text) {
  for (let i = 0; i < text.length; i++) {
    const code = text.codePointAt(i);
    if (code === undefined) continue;
    for (const [lo, hi] of FORBIDDEN_RANGES) {
      if (code >= lo && code <= hi) {
        return { code, char: String.fromCodePoint(code), index: i };
      }
    }
    if (code > 0xffff) i++; // surrogate pair
  }
  return null;
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'target' || name === 'dist') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, files);
    else if (EXTS.has(extname(name)) && !name.endsWith('.d.ts')) files.push(full);
  }
  return files;
}

const violations = [];
for (const dir of SCAN_DIRS) {
  let files;
  try {
    files = walk(join(ROOT, dir));
  } catch {
    continue; // directory not created yet
  }
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const hit = findChar(text);
    if (hit) {
      const line = text.slice(0, hit.index).split('\n').length;
      violations.push(`${file}:${line} contains forbidden symbol U+${hit.code.toString(16).padStart(4, '0')} (${hit.char})`);
    }
  }
}

if (violations.length > 0) {
  console.error('check-no-emoji FAILED: emoji/unicode symbols are prohibited as icons (design.md §4).');
  for (const v of violations) console.error(`  ${v}`);
  console.error('Use lucide-react icons via the ui-kit <Icon> wrapper instead.');
  process.exit(1);
}
console.log('check-no-emoji: OK');
