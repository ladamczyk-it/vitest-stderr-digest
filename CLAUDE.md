# vitest-stderr-digest

A Vitest reporter (`src/index.ts`, default-exported class) that collects stderr console output into a ranked, de-duplicated JSON digest.

- Gate: `npm run qoq:check` (fix with `npm run qoq:fix`); tests: `npm test`; build: `npm run build` (plain `tsc`, ESM only).
- Use house naming: `I`-prefixed interfaces, `T`-prefixed types, explicit return types, `toStrictEqual` in tests.
- `src/e2e.test.ts` runs real Vitest on `fixtures/noisy`; keep it in sync with the "What it captures" README section.
- Artifacts go under `<root>/.vitest/stderr-digest/` (Vitest's custom-reporter convention). Never read a string `test.outputFile`: it belongs to the json/junit reporters.
- Release: semantic-release from `main`, run locally (`npm run publish:full`), set up the same way as `~/Desktop/projects/cli-template`. Never publish without the owner's approval.
