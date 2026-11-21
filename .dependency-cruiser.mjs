/**
 * Architecture boundary rules (project.md §12, agent.md §4.3).
 * Run via `pnpm deps:check`.
 * @type {import('dependency-cruiser').IConfiguration}
 */
export default {
  forbidden: [
    {
      name: 'file-engine-must-not-import-graphics-engine',
      comment: 'agent.md §4.3: file-engine and graphics-engine must not import each other',
      severity: 'error',
      from: { path: '^packages/file-engine' },
      to: { path: '^packages/graphics-engine' },
    },
    {
      name: 'graphics-engine-must-not-import-file-engine',
      severity: 'error',
      from: { path: '^packages/graphics-engine' },
      to: { path: '^packages/file-engine' },
    },
    {
      name: 'document-model-must-stay-pure',
      comment: 'ERR-001: no rendering libs, React or Tauri inside document-model',
      severity: 'error',
      from: { path: '^packages/document-model' },
      to: { dependencyTypes: ['npm-dev'], pathNot: ['\\.test\\.', '\\.bench\\.'] },
    },
    {
      name: 'graphics-engine-only-imported-by-desktop-and-tests',
      severity: 'error',
      from: { pathNot: ['^apps/desktop', '^tests/', '^packages/graphics-engine'] },
      to: { path: '^packages/graphics-engine' },
    },
    {
      name: 'tauri-api-only-in-services',
      comment: 'project.md §9.3: only services/ may call invoke',
      severity: 'error',
      from: { pathNot: ['^apps/desktop/src/services', '^tests/'] },
      to: { path: 'node_modules/@tauri-apps' },
    },
    {
      name: 'no-deep-cross-package-imports',
      comment: 'ERR-008: public API is index.ts only',
      severity: 'error',
      from: {},
      to: { path: '^packages/[^/]+/src/(?!index)' },
    },
    {
      name: 'ui-kit-stays-generic',
      severity: 'warn',
      from: { path: '^packages/ui-kit' },
      to: { path: '^packages/(document-model|canvas-controller|graphics-engine|file-engine|history-engine)' },
    },
    {
      name: 'no-circular-dependencies',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphan-packages',
      severity: 'warn',
      from: { orphan: true, pathNot: ['^packages/shared-types'] },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: './tsconfig.json' },
    tsPreCompilationDeps: true,
    exclude: ['node_modules', '\\.test\\.', '__tests__', '(^|/)dist/', '\\.d\\.ts$'],
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
