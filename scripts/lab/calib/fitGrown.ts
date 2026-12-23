// What a breakthrough and a banner level are worth, from the matches of the `grown` suite:
//   node --import ./scripts/tsResolve.mjs scripts/lab/calib/fitGrown.ts [low|high|all] [steps]
// Coefficients are log odds of winning: per breakthrough, per banner and per level of it past the
// first, per 10 gold, per ln of guard and raze, per barracks. `steps`: each trait's three
// strengths on their own. The points beside them are what the last level is worth from 50:50, and
// `power` the share of power that is (win rate = 1 / (1 + (theirs / ours) ^ 5.45)).

import { UNIT_KEYS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';
import { logit } from './logit';
import { RowStore } from './rowStore';
import { SUITES } from './suites';

const STEEP = 5.45;
const [which = 'all', mode = ''] = process.argv.slice(2);
const ln = (v: number | undefined): number => Math.log((v ?? 100) / 100);
const banner = (s: Side): number => (s.relic === 1 ? s.relicLv ?? 0 : 0);

/** Name, value, and how much of it the last level is. */
const COLS: [string, (s: Side) => number, number][] = [
  ...UNIT_KEYS.flatMap((k, i): [string, (s: Side) => number, number][] => (mode === 'steps'
    ? [1, 2, 3].map((n): [string, (s: Side) => number, number] => [`${k} ${n}`, (s) => (s.trait?.[i] === n ? 1 : 0), 1])
    : [[k, (s) => s.trait?.[i] ?? 0, 3]])),
  ['banner', (s) => (banner(s) ? 1 : 0), 1], ['banner level', (s) => Math.max(0, banner(s) - 1), 9],
  ['gold /10', (s) => ((s.gold ?? 60) - 60) / 10, 18], ['guard', (s) => ln(s.guard), Math.log(2)], ['raze', (s) => ln(s.raze), Math.log(1.5)],
  ...[0, 1, 2, 3].map((r): [string, (s: Side) => number, number] => [`barracks ${r}`, (s) => (s.barracks === r ? 1 : 0), 1]),
];

const store = new RowStore();
const x: number[][] = [], wins: number[] = [], all: number[][] = [];
for (const c of SUITES.grown!().filter((k) => which === 'all' || k.name === which)) {
  for (const p of store.first(c)) {
    const { a, b } = c.sides(p[0]!.i);
    x.push(COLS.map(([, f]) => f(a) - f(b)));
    wins.push(p[0]!.win + p[1]!.win);
    const tot = (s: Side): number => (s.trait ?? []).reduce((q, n) => q + n, 0);
    all.push([tot(a) - tot(b)]);
  }
}
const f = logit(x, wins);
console.log(`${which}: ${2 * x.length} matches, log likelihood ${f.ll.toFixed(1)} (a coin: ${f.ll0.toFixed(1)})`);
COLS.forEach(([name, , top], j) => {
  const v = f.b[j]! * top;
  console.log(`${name.padEnd(14)} ${f.b[j]!.toFixed(3).padStart(8)} ±${(1.96 * f.se[j]!).toFixed(3)}   at the top ${(100 / (1 + Math.exp(-v)) - 50).toFixed(1).padStart(5)} ±${(49 * f.se[j]! * top).toFixed(1)} points, power ${(100 * v / STEEP).toFixed(2).padStart(6)}%`);
});
const g = logit(all, wins);
console.log(`any one breakthrough, the ten alike: ${g.b[0]!.toFixed(4)} ±${(1.96 * g.se[0]!).toFixed(4)}, power ${(100 * g.b[0]! / STEEP).toFixed(2)}%`);
