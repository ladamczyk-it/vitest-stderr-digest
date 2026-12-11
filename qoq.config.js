import { getNoRestrictedImportsPaths } from '@ladamczyk/qoq-eslint-v9-js';

const rules = {
  'no-restricted-imports': [1, { paths: getNoRestrictedImportsPaths() }],
};

export default {
  stats: true,
  prettier: { sources: ['.'] },
  knip: {
    entry: ['./src/index.ts'],
    project: ['./src/**/*.ts', './fixtures/**/*.js'],
    ignore: ['**/vitest.config.js', 'eslint.config.js', 'qoq.config.js', 'fixtures/**'],
    ignoreDependencies: ['dotenv', '@commitlint/cli', '@vitest/coverage-v8'],
  },
  eslint: [
    { template: 'qoq-eslint-v9-ts', files: ['src/**/*.ts'], ignores: ['src/**/*.test.ts'], rules },
    { template: 'qoq-eslint-v9-ts-vitest', files: ['src/**/*.test.ts'], rules },
  ],
};
