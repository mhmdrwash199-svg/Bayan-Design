#!/usr/bin/env node
/**
 * Guard: hardcoded colors and physical left/right CSS in UI code (ERR-007, project.md §12).
 * Tokens are defined ONLY in packages/ui-kit/src/styles/tokens.css (design.md §2).
 * Components must use var(--token) / Tailwind theme classes / logical properties.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_DIRS = ['packages/ui-kit/src', 'packages/graphics-engine/src', 'apps/desktop/src'];
const TOKEN_FILES = /tokens\.css$/;
const EXTS = new Set(['.ts', '.tsx', '.css']);
const EXCLUDED = /\.test\.(ts|tsx)$|\.stories\./;

const HEX_RE = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;
const PHYSICAL_RE = /(^|[\s:;{])(left|right|margin-left|margin-right|padding-left|padding-right)\s*:/;

function walk(dir, files = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return files; // not created yet
  }
  for (const name of entries) {
    if (name === 'node_modules' || name === 'dist') continue;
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
    if (TOKEN_FILES.test(file)) continue; // tokens.css is the single allowed definition site
    const text = readFileSync(file, 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      if (line.trimStart().startsWith('//') || line.trimStart().startsWith('*')) return;
      if (HEX_RE.test(line) && extname(file) !== '.ts') {
        violations.push(`${file}:${idx + 1} hardcoded hex color (use a theme token)`);
      } else if (HEX_RE.test(line) && extname(file) === '.ts' && !file.includes('graphics-engine')) {
        violations.push(`${file}:${idx + 1} hardcoded hex color in TS (use a theme token)`);
      }
      if (extname(file) === '.css' && PHYSICAL_RE.test(line)) {
        violations.push(`${file}:${idx + 1} physical left/right CSS (use logical properties, ERR-007)`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error('check-tokens FAILED:');
  for (const v of violations) console.error(`  ${v}`);
  console.error('Colors come from design.md §2 tokens only; CSS must use logical properties for RTL (design.md §9).');
  process.exit(1);
}
console.log('check-tokens: OK');
