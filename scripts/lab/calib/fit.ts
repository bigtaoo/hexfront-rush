// Fits what each loadout field is worth from the matches of the random cases already played:
//   node --import ./scripts/tsResolve.mjs scripts/lab/calib/fit.ts [low|high|all] [troops]
// Coefficients are log odds of winning per unit of ln(this side's / that side's); per 10 gold, per
// watchtower and per barracks as they are. `troops`: each troop on its own instead of the army.

import { UNIT_KEYS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';
import type { Case } from './calibCase';
import { logit } from './logit';
import { RowStore } from './rowStore';
import { SUITES } from './suites';

const [which = 'all', mode = ''] = process.argv.slice(2);
const ln = (v: number | undefined): number => Math.log((v ?? 100) / 100);
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

const COLS: [string, (s: Side) => number][] = [
  ...(mode === 'troops'
    ? UNIT_KEYS.flatMap((k, i): [string, (s: Side) => number][] => [[k + ' hp', (s) => ln(s.unitHp?.[i])], [k + ' atk', (s) => ln(s.unitAtk?.[i])]])
    : ([['all hp', (s) => mean((s.unitHp ?? [100]).map(ln))], ['all atk', (s) => mean((s.unitAtk ?? [100]).map(ln))]] as [string, (s: Side) => number][])),
  ['castle', (s) => ln(s.castle)], ['income', (s) => ln(s.income)], ['tower', (s) => ln(s.tower)], ['guard', (s) => ln(s.guard)], ['raze', (s) => ln(s.raze)],
  ['gold /10', (s) => ((s.gold ?? 60) - 60) / 10], ['towers', (s) => s.towers ?? 0],
  ...[0, 1, 2, 3].map((r): [string, (s: Side) => number] => [`barracks ${r}`, (s) => (s.barracks === r ? 1 : 0)]),
];

const store = new RowStore();
const cases: Case[] = SUITES.random!().filter((c) => which === 'all' || c.name === which);
const x: number[][] = [], wins: number[] = [];
for (const c of cases) {
  for (const p of store.first(c)) {
    const { a, b } = c.sides(p[0]!.i);
    x.push(COLS.map(([, f]) => f(a) - f(b)));
    wins.push(p[0]!.win + p[1]!.win);
  }
}
const f = logit(x, wins);
console.log(`${cases.map((c) => c.name).join('+')}: ${2 * x.length} matches, log likelihood ${f.ll.toFixed(1)} (a coin: ${f.ll0.toFixed(1)})`);
COLS.forEach(([name], j) => console.log(`${name.padEnd(14)} ${f.b[j]!.toFixed(3).padStart(8)} ±${(1.96 * f.se[j]!).toFixed(3)}`));
