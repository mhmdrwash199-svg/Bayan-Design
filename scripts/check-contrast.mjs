#!/usr/bin/env node
/**
 * WCAG AA contrast audit over design.md §2 tokens (design.md §2.5 — MANDATORY Phase 1).
 * Reads packages/ui-kit/src/styles/tokens.css (single token definition site),
 * computes contrast ratios, and fails on violations:
 *   - text pairs:  >= 4.5:1 (normal text)
 *   - UI pairs:    >= 3:1   (icons, focus boundaries, large text)
 * Any failing pair that required a token adjustment must be recorded in
 * project.md §17 Decisions Log (design.md §2.5 allows pre-lock adjustment).
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOKENS = join(ROOT, 'packages/ui-kit/src/styles/tokens.css');

function parseTokens(css, scope) {
  // crude but robust enough for our own controlled file
  const map = {};
  const re = /--([\w-]+)\s*:\s*([^;]+);/g;
  let inScope = scope === ':root';
  let match;
  const lines = css.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('[data-theme=')) {
      inScope = trimmed.includes("light") === (scope !== ':root');
    } else if (trimmed === ':root') {
      inScope = scope === ':root';
    }
    if (inScope) {
      const m = re.exec(line + ';');
      // re.exec with global regex is stateful — reset lastIndex each line
      re.lastIndex = 0;
      if (m && trimmed.includes(`--${m[1]}`)) map[`--${m[1]}`] = m[2].trim();
    }
  }
  return map;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
}

function rgbaToRgb(value) {
  const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/.exec(value);
  if (!m) return null;
  return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
}

function toRgb(value) {
  if (value.startsWith('#')) return hexToRgb(value);
  const rgba = rgbaToRgb(value);
  return rgba ?? null;
}

/** WCAG relative luminance (sRGB). */
function luminance([r, g, b]) {
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const css = readFileSync(TOKENS, 'utf8');
const dark = parseTokens(css, ':root');
const light = parseTokens(css, '[data-theme="light"]');

const V = (theme, token) => {
  const rgb = toRgb(theme[token]);
  if (!rgb) throw new Error(`token ${token} missing or unparseable (${theme[token]})`);
  return rgb;
};

/** [fgToken, bgToken, minimum, label] */
const PAIRS = [
  ['--text-primary', '--bg-surface', 4.5, 'text'],
  ['--text-primary', '--bg-elevated', 4.5, 'text'],
  ['--text-primary', '--bg-app', 4.5, 'text'],
  ['--text-secondary', '--bg-surface', 4.5, 'text'],
  ['--text-secondary', '--bg-elevated', 4.5, 'text'],
  ['--text-muted', '--bg-surface', 4.5, 'text'],
  ['--text-muted', '--bg-elevated', 4.5, 'text'],
  ['--text-muted', '--bg-secondary', 4.5, 'text'],
  ['--accent-primary', '--bg-surface', 3.0, 'ui-control'],
  ['--accent-primary', '--bg-elevated', 3.0, 'ui-control'],
  ['--status-success', '--bg-surface', 3.0, 'ui-control'],
  ['--status-danger', '--bg-surface', 3.0, 'ui-control'],
  ['--status-warning', '--bg-surface', 3.0, 'ui-control'],
  ['--status-info', '--bg-surface', 3.0, 'ui-control'],
  // Note: --border-default is deliberately NOT audited at 3:1 — WCAG 1.4.11
  // applies to boundaries required to identify controls (panel dividers are
  // decorative; focus ring --accent-primary and labels carry semantics).
  // Re-add here if a boundary becomes semantically meaningful.
];

const failures = [];
const report = [];
for (const [themeName, theme] of [['dark', dark], ['light', light]]) {
  for (const [fg, bg, min, kind] of PAIRS) {
    let ratio;
    try {
      ratio = contrast(V(theme, fg), V(theme, bg));
    } catch (e) {
      failures.push(`${themeName}: ${e.message}`);
      continue;
    }
    const pass = ratio >= min;
    report.push(`${pass ? 'PASS' : 'FAIL'}  ${themeName.padEnd(5)} ${fg} on ${bg} = ${ratio.toFixed(2)}:1 (need ${min}:1, ${kind})`);
    if (!pass) failures.push(`${themeName}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1 < ${min}:1`);
  }
}

console.log(report.join('\n'));
if (failures.length > 0) {
  console.error('\ncheck-contrast FAILED:');
  for (const f of failures) console.error(`  ${f}`);
  console.error('Adjust the token in tokens.css (design.md §2.5 permits pre-lock tuning) and record it in project.md Decisions Log.');
  process.exit(1);
}
console.log('\ncheck-contrast: OK');
