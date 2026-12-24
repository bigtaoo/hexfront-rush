// STATUS.md is the page read first, and its version is written by hand, apart from package.json's
// (D687). The first row of its "Now" table is held to the version the build names itself by
// (scripts/buildId.mjs), and so is the lock file: a bump moves all three or this fails.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string): string => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json')) as { version: string };

describe('the version', () => {
  it('stands in the first row of STATUS.md as in package.json', () => {
    const rows = read('STATUS.md').split('\n').filter((l) => /^\| Version \|/.test(l));
    expect(rows.length).toBe(1);
    expect(/^\| Version \| \*\*(\d+\.\d+\.\d+)\*\*/.exec(rows[0])?.[1]).toBe(version);
  });

  it('is the lock file\'s too', () => {
    const lock = JSON.parse(read('package-lock.json')) as { version: string; packages: Record<string, { version?: string }> };
    expect([lock.version, lock.packages[''].version]).toEqual([version, version]);
  });
});
