import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';

/**
 * Bayan Design ESLint (flat config).
 * Boundaries enforced here (see project.md §12, agent.md §7):
 * - `fabric` / `roughjs` imports: only inside packages/graphics-engine (ERR-001)
 * - `@tauri-apps/*`: only inside apps/desktop/src/services (ERR-006)
 * - cross-package imports must use package root (`@bayan/foo`), never deep paths (ERR-008)
 * - no `any`, no empty catches, no console in shipped code
 * - files <= 300 lines, functions <= 50 lines, complexity <= 10 (project.md §9.4)
 */
export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/target/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/src-tauri/**',
      'apps/desktop/src-tauri/gen/**',
    ],
  },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    // Type-checked linting for workspace source (has real tsconfigs)
    files: ['packages/**/*.ts', 'packages/**/*.tsx', 'apps/**/*.ts', 'apps/**/*.tsx'],
    ignores: ['apps/desktop/vite.config.ts'],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['apps/desktop/vite.config.ts'],
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 8,
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // NOTE: no languageOptions here — a parserOptions here would override the
    // projectService parserOptions above for every file (flat config replaces
    // languageOptions wholesale; it does not merge).
    plugins: {
      'jsx-a11y': jsxA11y,
      'react-hooks': reactHooks,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      // Stylistic: store-setter arrows (`() => store.set(x)`) are idiomatic React;
      // the rule misfires on intentional void returns. Off project-wide.
      '@typescript-eslint/no-confusing-void-expression': 'off',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-empty': ['error', { allowEmptyCatch: false }],
      // console.log/info/debug banned; warn/error allowed only via services/logger.ts
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='console'][callee.property.name=/^(log|info|debug)$/] ",
          message: 'Use the logger (services/logger.ts) instead of console.log/info/debug.',
        },
      ],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'eqeqeq': ['error', 'always'],
      'complexity': ['error', { max: 10 }],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      ...jsxA11y.configs.recommended.rules,
    },
  },
  {
    // Type-checked-only rules for workspace source
    files: ['packages/**/*.ts', 'packages/**/*.tsx', 'apps/**/*.ts', 'apps/**/*.tsx'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
  {
    // Pure logic packages must never import UI/rendering libraries (ERR-001, agent.md §4.3)
    files: [
      'packages/shared-types/**/*.ts',
      'packages/document-model/**/*.ts',
      'packages/history-engine/**/*.ts',
      'packages/canvas-controller/**/*.ts',
      'packages/file-engine/**/*.ts',
      'packages/vector-exporter/**/*.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['fabric', 'roughjs', 'react', 'react-dom', '@tauri-apps/*'],
              message:
                'Pure packages must stay DOM-free and renderer-free (project.md §9.6). Rendering belongs in graphics-engine, desktop concerns in apps/desktop.',
            },
          ],
        },
      ],
    },
  },
  {
    // Rendering libraries only inside graphics-engine (ERR-001)
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['packages/graphics-engine/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['fabric', 'fabric/*', 'roughjs', 'roughjs/*'],
              message:
                'Rendering libraries are importable only inside packages/graphics-engine (ERR-001).',
            },
          ],
        },
      ],
    },
  },
  {
    // Tauri IPC only through services layer (project.md §9.3)
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['apps/desktop/src/services/**', '**/*.test.*'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@tauri-apps/api', '@tauri-apps/api/*', '@tauri-apps/plugin-*'],
              message: 'Tauri IPC is only allowed in apps/desktop/src/services (project.md §9.3).',
            },
          ],
        },
      ],
    },
  },
  {
    // Cross-package imports: package root only (ERR-008, project.md §9.3)
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@bayan/*/*', '@bayan/*/*/**'],
              message:
                'Import @bayan packages by their root export only (public API = index.ts, project.md §9.3).',
            },
          ],
        },
      ],
    },
  },
  {
    // Test files: type-checked rules off (vitest/mock types confuse the project
    // service); behaviour is covered by the tests themselves.
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.bench.ts'],
    extends: [tseslint.configs.recommended],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off',
      'max-lines-per-function': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unnecessary-condition': 'off',
      '@typescript-eslint/unbound-method': 'off',
      // Type-information rules cannot run without parserServices in tests.
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
    },
  },
  {
    // Root configs and dev scripts: plain (non-type-checked) linting.
    // This block MUST stay after the global rules block so its `off` overrides win.
    files: ['*.mjs', '.*.mjs', '*.config.mjs', '*.config.ts', 'apps/desktop/vite.config.ts', 'apps/e2e/**/*.ts', 'scripts/*.mjs', 'tests/*.ts'],
    languageOptions: {
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
      globals: { console: 'readonly', process: 'readonly', URL: 'readonly', Buffer: 'readonly', require: 'readonly', module: 'readonly' },
    },
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off',
      'max-lines-per-function': 'off',
      '@typescript-eslint/no-unsafe-*': 'off',
      '@typescript-eslint/no-unnecessary-*': 'off',
      // Type-information rules cannot run without parserServices here.
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
    },
  },
);
