// Fails unless a web build is the one made from this checkout: its boot chunk must hold the id that
// scripts/buildId.mjs gives here, `<version>+<commit>` (D686). CI asks it of the build it is about to
// deploy and then of the site itself, because "the site answers" is true of the old build as well.
//
//   node scripts/checkLive.mjs dist                          a folder, once
//   node scripts/checkLive.mjs https://hexfront.gamestao.com a site, for up to a minute and a half:
//                                                            a deploy takes a moment to reach the edge
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { buildId } from './buildId.mjs';
import { pageProblem } from './liveBuild.mjs';

const TRIES = 18;
const PAUSE = 5_000;

const where = process.argv[2];
if (!where) {
  console.error('usage: node scripts/checkLive.mjs <folder or https://site>');
  process.exit(2);
}
const site = /^https?:\/\//.test(where);

async function fromSite(path) {
  // index.html by the address players open; everything else by its name
  const url = `${where.replace(/\/+$/, '')}/${path === 'index.html' ? '' : path}`;
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return r.text();
}
const fromFolder = (path) => readFileSync(join(where, path), 'utf8');

const id = buildId();
const tries = site ? TRIES : 1;
let problem = '';
for (let i = 1; i <= tries; i++) {
  if (i > 1) await sleep(PAUSE);
  problem = await pageProblem(id, site ? fromSite : fromFolder);
  if (!problem) break;
  if (site) console.log(`try ${i} of ${tries}: ${problem}`);
}
// no process.exit here: on Windows Node dies of an assertion when it is cut off with fetch's
// sockets still closing, and a right answer came out as a failure
if (problem) {
  console.error(`${where} is not the build of this checkout: ${problem}`);
  process.exitCode = 1;
} else console.log(`${where} is ${id}`);
