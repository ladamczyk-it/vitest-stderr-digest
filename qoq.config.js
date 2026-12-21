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
      { template: 'qoq-oxlint-js', files: ['src/**/*.ts'] },
      { template: 'qoq-oxlint-ts', files: ['src/**/*.ts'] },
      { template: 'qoq-oxlint-vitest', files: ['src/**/*.test.ts'] },
    ],
  },
};
