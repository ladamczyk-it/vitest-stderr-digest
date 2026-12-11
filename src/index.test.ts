import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import StderrDigestReporter, { normalize, type IStderrDigest } from './index.ts';

import type { Vitest } from 'vitest/node';

type TLog = Parameters<StderrDigestReporter['onUserConsoleLog']>[0];

const stderr = (content: string, taskId?: string): TLog => ({
  content,
  type: 'stderr',
  time: 0,
  size: 1,
  ...(taskId ? { taskId } : {}),
});

let root: string;
const fakeVitest = (outputFile?: string | Record<string, string>) =>
  ({
    config: { root, outputFile },
    state: {
      getReportedEntityById: (id: string) => ({
        module: { moduleId: join(root, `${id}.test.ts`) },
      }),
    },
  }) as unknown as Vitest;

const run = (reporter: StderrDigestReporter, logs: TLog[]) => {
  reporter.onTestRunStart();
  logs.forEach((log) => reporter.onUserConsoleLog(log));
  reporter.onTestRunEnd();
};

const read = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf-8')) as IStderrDigest;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'stderr-digest-unit-'));
});

describe('normalize', () => {
  it('replaces absolute paths, hex ids and numbers', () => {
    expect(normalize('at /home/a/b.js:12 id 0xDEADbeef')).toBe('at <path>:# id #');
  });
});

describe('StderrDigestReporter', () => {
  it('writes to .vitest/stderr-digest/report.json by default, grouping and ranking messages', () => {
    const reporter = new StderrDigestReporter();
    reporter.onInit(fakeVitest());
    run(reporter, [
      stderr('once', 'b'),
      stderr('\u001B[31mtook 12ms\u001B[39m', 'a'),
      stderr('took 300ms', 'b'),
      stderr('stdout line', 'a'),
      { ...stderr('ignored'), type: 'stdout' },
      stderr('   \n'),
      stderr('no task'),
    ]);

    const digest = read('.vitest/stderr-digest/report.json');
    expect(digest.totals).toStrictEqual({ writes: 5, uniqueMessages: 4, files: 3 });
    expect(digest.entries[0]).toStrictEqual({
      count: 2,
      files: ['a.test.ts', 'b.test.ts'],
      message: 'took 12ms',
    });
    expect(digest.entries.map((e) => e.files)).toContainEqual(['unknown']);
  });

  it('prefers the reporter option, then the stderr-digest key, and ignores a string outputFile', () => {
    const fromOption = new StderrDigestReporter({ outputFile: 'option.json' });
    fromOption.onInit(fakeVitest({ 'stderr-digest': 'keyed.json' }));
    run(fromOption, [stderr('x')]);
    expect(read('option.json').totals.writes).toBe(1);

    const fromKey = new StderrDigestReporter();
    fromKey.onInit(fakeVitest({ 'stderr-digest': 'keyed.json', json: 'results.json' }));
    run(fromKey, [stderr('x')]);
    expect(read('keyed.json').totals.writes).toBe(1);

    const fromString = new StderrDigestReporter();
    fromString.onInit(fakeVitest('results.json'));
    run(fromString, [stderr('x')]);
    expect(read('.vitest/stderr-digest/report.json').totals.writes).toBe(1);
  });

  it('starts a fresh digest on every run, as in watch mode', () => {
    const reporter = new StderrDigestReporter();
    reporter.onInit(fakeVitest());
    run(reporter, [stderr('first')]);
    run(reporter, [stderr('second')]);

    expect(read('.vitest/stderr-digest/report.json').entries).toStrictEqual([
      { count: 1, files: ['unknown'], message: 'second' },
    ]);
  });
});
