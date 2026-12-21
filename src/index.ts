import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

import type { Reporter, Vitest } from 'vitest/node';

type TConsoleLog = Parameters<NonNullable<Reporter['onUserConsoleLog']>>[0];

interface IEntry {
  count: number;
  message: string;
  files: Set<string>;
}

export interface IStderrDigestOptions {
  /** Where to write the digest, relative to the Vitest root. Wins over `test.outputFile`. */
  outputFile?: string;
}

export interface IStderrDigest {
  generatedAt: string;
  totals: { writes: number; uniqueMessages: number; files: number };
  entries: { count: number; files: string[]; message: string }[];
}

/** Key under `test.outputFile` when it is an object (`{ 'stderr-digest': 'path.json' }`). */
const OUTPUT_KEY = 'stderr-digest';
/** Vitest asks custom reporters to keep artifacts in their own folder under `<root>/.vitest`. */
const DEFAULT_OUTPUT = `.vitest/${OUTPUT_KEY}/report.json`;
/**
 * @todo Stripping ANSI SGR escape sequences requires matching ESC (U+001B).
 */
// eslint-disable-next-line no-control-regex
const ANSI = /\u001B\[[0-9;]*m/g;

/** Groups messages that differ only by absolute paths, hex ids or numbers. */
export const normalize = (message: string): string =>
  message.replaceAll(/(?:\/[\w.@-]+){2,}/g, '<path>').replaceAll(/0x[\da-f]+|\d+/gi, '#');

/**
 * Collects every stderr write made during a run and writes a de-duplicated JSON digest, sorted by
 * count. Messages that differ only by numbers, hex ids or absolute paths are grouped; the first
 * occurrence is kept in full, uncropped.
 */
export default class StderrDigestReporter implements Reporter {
  private readonly entries = new Map<string, IEntry>();
  private vitest?: Vitest;
  private raw = 0;

  constructor(private readonly options: IStderrDigestOptions = {}) {}

  onInit(vitest: Vitest): void {
    this.vitest = vitest;
  }

  // Watch mode reruns reuse the instance: each run gets a fresh digest.
  onTestRunStart(): void {
    this.entries.clear();
    this.raw = 0;
  }

  onUserConsoleLog(log: TConsoleLog): void {
    if (log.type !== 'stderr') {
      return;
    }

    const message = log.content.replace(ANSI, '').trim();
    if (!message) {
      return;
    }

    const key = normalize(message);
    const entry = this.entries.get(key) ?? { count: 0, message, files: new Set<string>() };
    entry.count += 1;
    entry.files.add(this.fileOf(log));
    this.entries.set(key, entry);
    this.raw += 1;
  }

  onTestRunEnd(): void {
    const entries = [...this.entries.values()]
      .sort((a, b) => b.count - a.count)
      .map(({ count, message, files }) => ({ count, files: [...files].sort(), message }));
    const files = new Set(entries.flatMap((entry) => entry.files));

    const digest: IStderrDigest = {
      generatedAt: new Date().toISOString(),
      totals: { writes: this.raw, uniqueMessages: entries.length, files: files.size },
      entries,
    };

    const output = this.outputFile();
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, `${JSON.stringify(digest, null, 2)}\n`, 'utf-8');
  }

  private get root(): string {
    return this.vitest?.config.root ?? process.cwd();
  }

  private outputFile(): string {
    const configured = this.vitest?.config.outputFile;
    // A string `outputFile` belongs to built-in reporters (json, junit); reading it would overwrite their file.
    const keyed = typeof configured === 'object' ? configured[OUTPUT_KEY] : undefined;
    const path = this.options.outputFile ?? keyed ?? DEFAULT_OUTPUT;
    return resolve(this.root, path);
  }

  // `log.origin` is a stack trace (only with `printConsoleTrace`), not a path, so the task is the only source.
  private fileOf({ taskId }: TConsoleLog): string {
    const entity = taskId ? this.vitest?.state.getReportedEntityById(taskId) : undefined;
    if (!entity) {
      return 'unknown';
    }
    return relative(this.root, entity.type === 'module' ? entity.moduleId : entity.module.moduleId);
  }
}
