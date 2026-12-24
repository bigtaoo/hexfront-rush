// What each field phase 5 adds to is worth, from the matches of the `factors` suite:
//   node --import ./scripts/tsResolve.mjs scripts/lab/calib/fitFactors.ts [100|150]
// `weight` is the one economy/power.ts wants: log odds per ln of the ratio, over the formula's
// steepness (win rate = 1 / (1 + (theirs / ours) ^ 5.45)). Beside it the weight there is now.

import { POWER } from '../../../src/app/meta/core/economy/power';
import type { Side } from '../loadoutArg';
import { logit } from './logit';
import { RowStore } from './rowStore';
import { SUITES } from './suites';

const STEEP = 5.45;
const ln = (v: number | undefined): number => Math.log((v ?? 100) / 100);
const COLS: [string, (s: Side) => number, number][] = [
  ['hp', (s) => ln(s.unitHp?.[0]), POWER.units * POWER.hpShare], ['atk', (s) => ln(s.unitAtk?.[0]), POWER.units * (1 - POWER.hpShare)],
  ['income', (s) => ln(s.income), POWER.income], ['tower', (s) => ln(s.tower), POWER.tower],
  ['guard', (s) => ln(s.guard), POWER.guard], ['raze', (s) => ln(s.raze), POWER.raze],
];

const store = new RowStore(), x: number[][] = [], wins: number[] = [];
for (const c of SUITES.factors!().filter((k) => k.name.includes(process.argv[2] ?? ''))) for (const p of store.first(c)) {
  const { a, b } = c.sides(p[0]!.i);
  x.push(COLS.map(([, f]) => f(a) - f(b)));
  wins.push(p[0]!.win + p[1]!.win);
}
const f = logit(x, wins);
console.log(`${2 * x.length} matches, log likelihood ${f.ll.toFixed(1)} (a coin: ${f.ll0.toFixed(1)})`);
COLS.forEach(([name, , now], j) => console.log(`${name.padEnd(8)} weight ${(f.b[j]! / STEEP).toFixed(3).padStart(7)} ±${((1.96 * f.se[j]!) / STEEP).toFixed(3)}   now ${now.toFixed(3)}`));
