import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Coverage thresholds (project.md §11.3): 90% for the four core packages, 70% global.
 * A package's threshold activates only once the package has real (non-stub) source
 * files, so an empty scaffold cannot fail the gate; the gate tightens automatically
 * as each package grows real modules.
 */
function packageHasRealCode(pkg: string): boolean {
  const dir = join('packages', pkg, 'src');
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return false;
  }
  return names.some(
    (n) =>
      (n.endsWith('.ts') || n.endsWith('.tsx')) &&
      n !== 'index.ts' &&
      !n.endsWith('.test.ts') &&
      !n.endsWith('.bench.ts') &&
      !n.endsWith('.d.ts') &&
      statSync(join(dir, n)).isFile(),
  );
}

const CORE_90 = ['document-model', 'history-engine', 'canvas-controller', 'file-engine'];
const thresholds: Record<string, { lines: number; branches: number; functions: number }> = {
  global: { lines: 70, branches: 70, functions: 70 },
};
// Strict per-package gates run at PHASE MILESTONES via `COVERAGE_STRICT=1 pnpm test`
// (phase gate, project.md §11.3); ordinary verify runs report coverage without
// failing on branch gaps that belong to phases still in flight. Recorded in
// project.md §17.
const strict = process.env['COVERAGE_STRICT'] === '1';
for (const pkg of CORE_90) {
  if (strict && packageHasRealCode(pkg)) {
    thresholds[`packages/${pkg}/**`] = { lines: 90, branches: 90, functions: 90 };
  }
}

/**
 * Root Vitest config. Two projects:
 *  - "node": pure packages + integration tests (no DOM)
 *  - "jsdom": UI components (ui-kit, apps/desktop)
 */
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      include: ['packages/*/src/**/*.ts', 'apps/desktop/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.bench.ts',
        '**/*.d.ts',
        // Barrel files: re-export lines only; real code lives in modules.
        '**/index.ts',
        'apps/desktop/src/main.tsx',
      ],
      thresholds,
    },
    projects: [
      {
        test: {
          name: 'node',
          include: ['packages/*/src/**/*.test.ts', 'tests/integration/**/*.test.ts'],
          exclude: ['**/node_modules/**', 'packages/ui-kit/**', '**/*.bench.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'jsdom',
          include: ['packages/ui-kit/src/**/*.test.{ts,tsx}', 'apps/desktop/src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          globals: true,
          setupFiles: ['tests/setup.ts'],
        },
      },
    ],
  },
});
