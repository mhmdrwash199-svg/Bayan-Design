/**
 * ERR-001 regression test: document-model must never import rendering libs,
 * React or Tauri. Static check over the package source (dependency-cruiser
 * enforces the same boundary in `pnpm deps:check`; this test keeps the guard
 * visible next to the code, per agent.md §8 registry paths).
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)));
const FORBIDDEN = ['fabric', 'roughjs', 'konva', 'pixi.js', 'react', 'react-dom', '@tauri-apps'];

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full);
    return entry.name.endsWith('.ts') ? [full] : [];
  });
}

describe('document-model isolation (ERR-001)', () => {
  it('contains no imports of rendering/UI/Tauri libraries', () => {
    const violations: string[] = [];
    for (const file of listFiles(SRC)) {
      const text = readFileSync(file, 'utf8');
      for (const lib of FORBIDDEN) {
        const re = new RegExp(`from ['"]${lib.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}`, 'm');
        if (re.test(text)) violations.push(`${file}: imports ${lib}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('has zero runtime dependencies beyond shared-types and zod', () => {
    const pkg: { dependencies?: Record<string, string> } = JSON.parse(readFileSync(join(SRC, '..', 'package.json'), 'utf8'));
    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual(['@bayan/shared-types', 'zod']);
  });
});
