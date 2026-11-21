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
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Root configs and dev scripts: plain (non-type-checked) linting
    files: ['*.config.mjs', '*.config.ts', 'scripts/*.mjs'],
    languageOptions: {
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
      globals: { console: 'readonly', process: 'readonly', URL: 'readonly' },
    },
    rules: {
      '@typescript-eslint/no-unsafe-*': 'off',
      '@typescript-eslint/no-unnecessary-*': 'off',
    },
  },
  {
    languageOptions: {
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
      globals: { console: 'readonly', process: 'readonly' },
    },
    plugins: {
      'jsx-a11y': jsxA11y,
      'react-hooks': reactHooks,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-console': 'error',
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
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.bench.ts', 'scripts/**/*.mjs'],
    rules: {
      'no-console': 'off',
      'max-lines-per-function': 'off',
    },
  },
);
