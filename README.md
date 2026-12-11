# vitest-stderr-digest

[![npm](https://img.shields.io/npm/v/@ladamczyk/vitest-stderr-digest)](https://www.npmjs.com/package/@ladamczyk/vitest-stderr-digest)
[![CI](https://github.com/ladamczyk-it/vitest-stderr-digest/actions/workflows/main.yml/badge.svg)](https://github.com/ladamczyk-it/vitest-stderr-digest/actions/workflows/main.yml)
[![license](https://img.shields.io/npm/l/@ladamczyk/vitest-stderr-digest)](./LICENSE)

A [Vitest](https://vitest.dev) reporter that turns stderr noise into a ranked, de-duplicated JSON digest you can act on.

## Why

A green test run can still print thousands of lines to stderr: `act()` warnings, deprecation notices, prop-type
errors, stray `console.error` calls. Scrolled past in a terminal, it is impossible to tell which warning matters, how
often it fires or which test files cause it, so nobody fixes it and the noise keeps growing.

This reporter collects every stderr message in a run and writes **one JSON file** with:

- each distinct message, **once**, with its first occurrence kept in full (stack and all);
- **how many times** it was printed, with the list sorted worst first;
- **which test files** printed it.

That gives a person, a CI check or an AI agent a to-do list: fix the top entry, re-run, and see the count drop.

## Install

```bash
npm i -D @ladamczyk/vitest-stderr-digest
```

It needs `vitest` 4 or 5 and Node 22.22+, 24.15+ or 26+. The package is ESM only, like `vitest/node`.

## Usage

Add it **next to** your usual reporter. It writes a file and prints nothing.

```js
// vitest.config.js
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    reporters: ['default', '@ladamczyk/vitest-stderr-digest'],
  },
});
```

The digest is written to `.vitest/stderr-digest/report.json` under the project root, following Vitest's
[artifact convention for custom reporters](https://vitest.dev/api/advanced/reporters). Add `.vitest` to `.gitignore`.

### Choosing the output file

Any of these work. The first one set wins:

```js
// 1. reporter option
reporters: ['default', ['@ladamczyk/vitest-stderr-digest', { outputFile: 'reports/stderr.json' }]],

// 2. Vitest's per-reporter outputFile key
outputFile: { 'stderr-digest': 'reports/stderr.json' },

// 3. default: .vitest/stderr-digest/report.json
```

From the CLI:

```bash
vitest run --reporter=default --reporter=@ladamczyk/vitest-stderr-digest --outputFile.stderr-digest=reports/stderr.json
```

The reporter ignores a plain string `outputFile` (`--outputFile=results.json`), because that path belongs to the
built-in `json`/`junit` reporters and the digest would overwrite their file.

The class is the default export, so you can also pass an instance:

```js
import StderrDigestReporter from '@ladamczyk/vitest-stderr-digest';

reporters: ['default', new StderrDigestReporter({ outputFile: 'reports/stderr.json' })],
```

## Output

```json
{
  "generatedAt": "2026-12-11T10:31:58.060Z",
  "totals": { "writes": 4, "uniqueMessages": 2, "files": 2 },
  "entries": [
    {
      "count": 3,
      "files": ["src/a.test.ts", "src/b.test.ts"],
      "message": "Warning: item 1 failed at /home/ci/app/src/a.js"
    },
    {
      "count": 1,
      "files": ["src/b.test.ts"],
      "message": "Deprecated: use bar()"
    }
  ]
}
```

| Field                   | Meaning                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `totals.writes`         | stderr writes received from Vitest in this run                                                  |
| `totals.uniqueMessages` | number of entries after grouping                                                                |
| `totals.files`          | distinct test files that wrote to stderr                                                        |
| `entries[].count`       | how many writes fell into this group; entries are sorted by it, descending                      |
| `entries[].files`       | test files (relative to the Vitest root) that produced it, sorted                               |
| `entries[].message`     | the first occurrence, verbatim except that ANSI colours and surrounding whitespace are stripped |

TypeScript users can import the shape: `import type { IStderrDigest } from '@ladamczyk/vitest-stderr-digest'`.

### How grouping works

Two messages fall into one group when they are the same after normalising:

- absolute paths (`/home/ci/app/src/a.js`) become `<path>`;
- hex ids (`0xdeadbeef`) and numbers (`12ms`, `line 42`) become `#`.

So `Warning: item 1 failed at /home/ci/x.js` and `Warning: item 22 failed at /tmp/y.js` count as one warning.

## Recipes

**Fail CI when noise grows** (with [`jq`](https://jqlang.org)):

```bash
vitest run
test "$(jq '.totals.writes' .vitest/stderr-digest/report.json)" -le 50 || { echo "stderr budget exceeded"; exit 1; }
```

**Show the top 5 offenders:**

```bash
jq -r '.entries[:5][] | "\(.count)× \(.files | join(", "))\n  \(.message | split("\n")[0])"' .vitest/stderr-digest/report.json
```

**Hand it to an AI agent:** point your coding agent at the file ("fix the top entry in
`.vitest/stderr-digest/report.json`, then re-run the tests"). The file has the full first message and the files that
print it, so the agent does not have to scroll through test logs.

**Watch mode:** each re-run replaces the digest, so the file always describes the latest run.

## What it captures and what it misses

- It captures everything Vitest intercepts as stderr: `console.error`, `console.warn`, `console.trace` and
  `console.assert`, whether called by your code, by libraries or by the framework under test.
- It does **not** capture direct `process.stderr.write(...)` calls. Vitest prints those straight to the terminal
  without passing them to reporters.
- Vitest batches writes from one test made in the same tick into a single message, so two `console.error` calls in a row
  show up as one entry with both lines.
- Writes that Vitest cannot attach to a test file are listed under `"unknown"`.
- If `onConsoleLog` returns `false` for a message, or `silent` is on, Vitest drops the message before reporters see it.

## Development

> **Note:** this project was "vibe coded", designed and implemented with
> [Claude Code](https://claude.com/claude-code), Anthropic's agentic CLI.

```bash
npm test               # vitest run (unit + an end-to-end run on fixtures/noisy)
npm run qoq:check      # quality gate: ESLint + Prettier + knip + jscpd
npm run qoq:fix        # auto-fix what the gate can
npm run build          # src/ → lib/
```

The `pre-push` hook runs the gate, the tests and the build. Commits follow
[Conventional Commits](https://www.conventionalcommits.org), which semantic-release uses to cut versions
(`npm run publish:full`).

## Author

**Łukasz Adamczyk**: [adamczyk.ovh](https://adamczyk.ovh/)

## License

[MIT](./LICENSE)
