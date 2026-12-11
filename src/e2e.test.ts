import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';
import { startVitest } from 'vitest/node';

import StderrDigestReporter, { type IStderrDigest } from './index.ts';

const root = resolve(import.meta.dirname, '../fixtures/noisy');

describe('StderrDigestReporter in a real Vitest run', () => {
  it('writes a ranked digest of console stderr output', async () => {
    const outputFile = join(mkdtempSync(join(tmpdir(), 'stderr-digest-')), 'digest.json');
    const vitest = await startVitest([], {
      root,
      watch: false,
      reporters: [new StderrDigestReporter()],
      outputFile: { 'stderr-digest': outputFile },
    });
    await vitest.close();

    const digest = JSON.parse(readFileSync(outputFile, 'utf-8')) as IStderrDigest;

    expect(digest.totals).toStrictEqual({ writes: 4, uniqueMessages: 2, files: 2 });
    expect(digest.entries).toStrictEqual([
      {
        count: 3,
        files: ['a.test.js', 'b.test.js'],
        message: expect.stringMatching(/^Warning: item \d+ failed at /) as string,
      },
      { count: 1, files: ['b.test.js'], message: 'Deprecated: use bar()' },
    ]);
  });
});
