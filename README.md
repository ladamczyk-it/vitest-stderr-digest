# vitest-stderr-digest

![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/ladamczyk-it/vitest-stderr-digest/main.yml?logo=github&style=for-the-badge)
![NPM Downloads](https://img.shields.io/npm/dm/%40ladamczyk%2Fvitest-stderr-digest?logo=npm&style=for-the-badge)

![NPM Version](https://img.shields.io/npm/v/%40ladamczyk%2Fvitest-stderr-digest?label=NPM%20version)
![NPM Unpacked Size](https://img.shields.io/npm/unpacked-size/%40ladamczyk%2Fvitest-stderr-digest?label=Size)
![NPM License](https://img.shields.io/npm/l/%40ladamczyk%2Fvitest-stderr-digest?label=License&color=blue)

[![Homepage](https://img.shields.io/github/package-json/homepage/ladamczyk-it/vitest-stderr-digest?label=Homepage&color=orange&style=plastic)](https://github.com/ladamczyk-it/vitest-stderr-digest#readme)
[![Author](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fladamczyk-it%2Fvitest-stderr-digest%2Frefs%2Fheads%2Fmain%2Fpackage.json&query=%24.author.name&label=Author&color=orange&style=plastic)](https://adamczyk.ovh/)

A zero-stdout [Vitest](https://vitest.dev) reporter that makes test `stderr` AI-readable — compressing noisy, repetitive warnings into one ranked, de-duplicated JSON digest for coding agents and CI.

## Why

A green test run can still dump thousands of lines to `stderr`: React `act()` warnings, deprecation notices, prop-type errors, stray `console.error` calls inside caught paths. Humans scroll past that wall of text. **AI coding agents cannot:**

- **Context-window burn:** repeating a 30-line component stack 80 times floods the agent's context window with tens of thousands of redundant tokens and triggers early compaction.
- **Truncation blindness:** agent harnesses cap long terminal output to head + tail, hiding new warnings introduced by the current diff right in the truncated middle.
- **No prioritization:** interleaved logs with ANSI codes, absolute paths and dynamic numbers force an agent to burn turns writing throwaway scripts just to see which warning fires most or which file emitted it.
- **The `--silent` trap:** muting `stderr` saves tokens at the cost of blinding the agent to real defects (`act()` flakes, swallowed exceptions, upcoming breaking deprecations).

`@ladamczyk/vitest-stderr-digest` solves this with **lossless compression of repeated diagnostics**. It captures every `stderr` write during a run, prints nothing to the terminal, and writes **one structured JSON file** with:

- each distinct message **once**, with its first occurrence kept verbatim (full stack trace intact);
- **how many times** it fired, ranked worst-first so the agent fixes the biggest offender first;
- **which test files** produced it, ready to open and resolve.

Point your coding agent (Claude Code, Codex, Antigravity or a CI triage bot) at one compact file instead of raw terminal logs, then re-run and watch the counts drop.

## Install

```bash
npm i -D @ladamczyk/vitest-stderr-digest
```

It needs `vitest` 4 or 5 and Node 22.22+, 24.15+ or 26+. The package is ESM only, like `vitest/node`.

## Usage

Add it **next to** your usual reporter. It writes a file and emits nothing to stdout or stderr, keeping agent and CI terminal output clean.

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

TypeScript consumers can import the shape directly: `import type { IStderrDigest } from '@ladamczyk/vitest-stderr-digest'`.

### How grouping works

Two messages fall into one group when they match after `normalize()` strips dynamic noise:

- absolute paths (`/home/ci/app/src/a.js`) become `<path>`;
- hex ids (`0xdeadbeef`) and numbers (`12ms`, `line 42`) become `#`.

Normalization applies **only to the grouping key**. The stored `entries[].message` remains verbatim so an agent gets the exact first stack trace to debug. So `Warning: item 1 failed at /home/ci/x.js` and `Warning: item 22 failed at /tmp/y.js` collapse into one `count: 2` entry without losing the original detail.

## Recipes

**Give your AI agent structured stderr context:** point `CLAUDE.md` / `AGENTS.md` or your prompt directly at the digest:

> Run `vitest run`, then inspect `.vitest/stderr-digest/report.json`. Fix the highest-`count` entries across the listed `files` and re-run until `totals.writes` drops to zero (or explain any intentional stderr in the test).

**Fail CI when noise grows** (with [`jq`](https://jqlang.org)):

```bash
vitest run
test "$(jq '.totals.writes' .vitest/stderr-digest/report.json)" -le 50 || { echo "stderr budget exceeded"; exit 1; }
```

**Show the top 5 offenders:**

```bash
jq -r '.entries[:5][] | "\(.count)× \(.files | join(", "))\n  \(.message | split("\n")[0])"' .vitest/stderr-digest/report.json
```

**Watch mode:** each re-run replaces the digest, so the file always reflects the latest run.

## What it captures and what it misses

- It captures everything Vitest intercepts as stderr: `console.error`, `console.warn`, `console.trace` and
  `console.assert`, whether called by your code, by libraries or by the framework under test.
- It does **not** capture direct `process.stderr.write(...)` calls. Vitest prints those straight to the terminal
  without passing them to reporters.
- Vitest batches writes from one test made in the same tick into a single message, so two `console.error` calls in a row
  show up as one entry with both lines.
- Writes that Vitest cannot attach to a test file are listed under `"unknown"`.
- If `onConsoleLog` returns `false` for a message, or `silent` is on, Vitest drops the message before reporters see it.

## License

[MIT](./LICENSE)
