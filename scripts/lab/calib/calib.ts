// The loadout calibration's match bench (docs/meta/calib.md).
//   node --import ./scripts/tsResolve.mjs scripts/lab/calib/calib.ts <suite> [pairs=20]
//   SECS=55   stop handing out matches after so many seconds (run it again to go on);
//             0: play nothing, only print what there is
//   J=10      threads, at most half the machine's
//   ONLY=x    the cases whose name has x in it
//   FROM=x    start at pair x and not at 0: seeds nothing was tuned on, for the last word
// Prints what is played so far, from the files under data/calib/ (rowStore.ts).

import { line } from './calibStats';
import { MatchPool } from './matchPool';
import { RowStore } from './rowStore';
import { SUITES } from './suites';

const [suite = '', n = '20'] = process.argv.slice(2);
const make = SUITES[suite];
if (!make) throw new Error(`calib.ts <suite> [pairs]; suites: ${Object.keys(SUITES).join(' ')}`);
const cases = make().filter((c) => c.name.includes(process.env.ONLY ?? ''));
const pairs = Number(n), from = Number(process.env.FROM ?? 0);
const store = new RowStore();
const t0 = performance.now();
const left = await new MatchPool(store).play(cases, pairs, Number(process.env.SECS ?? 55), from);
for (const c of cases) console.log(line(c.name, store.first(c, pairs, from)));
console.log(`${Math.round((performance.now() - t0) / 1000)} s; ${left ? `${left} pairs still to play` : 'complete'}`);
