import config from '@ladamczyk/qoq-oxfmt';

export default {
  ...config,
  ignorePatterns: [
    '.vscode',
    'lib',
    'coverage',
    'tsconfig.json',
    'CHANGELOG.md',
    '.vitest',
    'fixtures',
  ],
};
