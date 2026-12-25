// What a script of this directory is started with, and how it ends: the build, the save, the folder
// it writes to, and the list of what was wrong. All of it has a default, so that `node
// scripts/lab/verify/sweep.mjs` after `npm run build` is enough, here and in ci.yml (D710).
//
//   --root=<dist>       the build to look at (dist/ of this folder)
//   --full=<full.json>  the save that has everything (made by fullSave.ts)
//   --out=<folder>      pictures and lists (verify-out/<script>)

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = fileURLToPath(new URL('../../../', import.meta.url));

/** `--name=value` of the command line. */
export const arg = (name, std) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? std;

/** A port nobody holds now, for a program that has to be told one. */
export function freePort() {
  return new Promise((ok, fail) => {
    const s = createServer().once('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

/** Runs `jobs` (functions), `n` at a time. */
export async function several(jobs, n) {
  const left = [...jobs];
  await Promise.all(Array.from({ length: n }, async () => {
    for (let job = left.shift(); job; job = left.shift()) await job();
  }));
}

export class Run {
  /** `name`: the script's. */
  constructor(name) {
    this.name = name;
    this.began = Date.now();
    this.root = arg('root', join(REPO, 'dist'));
    this.out = resolve(arg('out', join(REPO, 'verify-out', name))); // Chrome takes no profile folder by a relative path
    this.faults = [];
    mkdirSync(this.out, { recursive: true });
  }

  /** The save that has everything. */
  full() {
    const file = arg('full');
    if (file) return JSON.parse(readFileSync(file, 'utf8'));
    return JSON.parse(execFileSync(process.execPath, ['--import', new URL('../../tsResolve.mjs', import.meta.url).href, join(REPO, 'scripts/lab/verify/fullSave.ts')], { encoding: 'utf8' }));
  }

  /** Something is wrong: `where` (which page or panel, in which run) and `what`. */
  fault(where, what) {
    if (this.faults.some((f) => f.where === where && f.what === what)) return;
    this.faults.push({ where, what });
    console.log(`WRONG  ${where}: ${what}`);
  }

  /** The last lines: what was wrong once more, together. The process ends with 1 when anything was. */
  end() {
    const secs = Math.round((Date.now() - this.began) / 1000);
    console.log(`\n${this.name}: ${this.faults.length ? `${this.faults.length} wrong` : 'nothing wrong'}, ${secs} s, ${this.out}`);
    for (const { where, what } of this.faults) {
      // GitHub puts these lines on the run's own page
      console.log(process.env.GITHUB_ACTIONS ? `::error title=${this.name}::${where}: ${what.replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}` : `  ${where}: ${what}`);
    }
    if (this.faults.length) process.exitCode = 1;
  }
}
