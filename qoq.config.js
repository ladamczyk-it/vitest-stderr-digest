import { getNoRestrictedImportsPaths } from '@ladamczyk/qoq-oxlint-js';

const rules = {
  'eslint/no-restricted-imports': ['warn', { paths: getNoRestrictedImportsPaths() }],
};

export default {
  stats: true,
  justifyDisable: { severity: 'error' },
  format: { sources: ['.'] },
  knip: {
    entry: ['./src/index.ts'],
    project: ['./src/**/*.ts', './fixtures/**/*.js'],
    ignore: ['fixtures/**'],
    ignoreDependencies: ['dotenv', '@commitlint/cli', '@vitest/coverage-v8'],
  },
  lint: {
    engine: 'oxlint',
    configs: [
      { template: 'qoq-oxlint-ts', files: ['src/**/*.ts'], ignores: ['src/**/*.test.ts'], rules },
      { template: 'qoq-oxlint-ts-vitest', files: ['src/**/*.test.ts'], rules },
    ],
  },
};
