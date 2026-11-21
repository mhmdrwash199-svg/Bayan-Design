export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      [
        'workspace',
        'shared-types',
        'document-model',
        'history-engine',
        'canvas-controller',
        'graphics-engine',
        'file-engine',
        'vector-exporter',
        'ui-kit',
        'desktop',
        'tauri',
        'e2e',
        'docs',
        'scripts',
        'tooling',
      ],
    ],
    'subject-max-length': [2, 'always', 100],
  },
};
