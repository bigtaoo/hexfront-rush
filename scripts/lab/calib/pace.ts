// Where a player stands on the ladder on day 1, 7, 30 and 90, given what a level is worth, how
// fast levels come (META-PLAN.md 7.2) and the tier table: the arena's own rules (6.1) played out
// some thousands of times with the measured odds, P(win) = 1 / (1 + (rival / player)^k).
//   node --import ./scripts/tsResolve.mjs scripts/lab/calib/pace.ts [k=5.5]
//   LEVEL=6 BARRACKS=1   percent a troop's level and a barracks level give
//   STEP=5               percent from tier to tier (instead of the draft table)
//   EDGE=0               what the player is better than the AI by, in log odds
//   GAMES=10             arena matches a day

import { Prng } from '../../../src/sim/prng';
import { BIG_TIERS } from '../../../src/app/meta/core/tierTable';
import { FORMULAS } from './formulas';
import type { Side } from '../loadoutArg';

const env = (k: string, d: number): number => Number(process.env[k] ?? d);
const K = Number(process.argv[2] ?? 5.5);
const LEVEL = env('LEVEL', 6) / 100, HP = env('BARRACKS', 1) / 100, STEP = env('STEP', 0) / 100, EDGE = env('EDGE', 0), GAMES = env('GAMES', 10);
const DRAFT = [1, 1.05, 1.1, 1.16, 1.22, 1.28, 1.34, 1.41, 1.48, 1.55, 1.63, 1.71, 1.8, 1.89, 1.98, 2.08];
const BASE = process.env.BASE ? process.env.BASE.split(',').map(Number) : STEP ? DRAFT.map((_, i) => (1 + STEP) ** i) : DRAFT;

/** Day, troops' level, buildings' level. */
const GROWTH: readonly [number, number, number][] = [[0, 1, 0], [1, 2.5, 3], [7, 5, 8], [30, 8.5, 15], [90, 12, 24], [200, 15, 30]];
function levels(day: number): [number, number] {
  const j = Math.max(1, GROWTH.findIndex(([d]) => d >= day)), a = GROWTH[j - 1]!, b = GROWTH[j]!, t = (day - a[0]) / (b[0] - a[0]);
  return [a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}
export function grown(day: number): Side {
  const [t, b] = levels(day), m = 1 + LEVEL * (t - 1);
  return {
    unitHp: Array(10).fill(100 * m * (1 + HP * b)), unitAtk: Array(10).fill(100 * m),
    castle: 100 + 3 * b, income: 100 + 0.4 * b, tower: 100 + 3 * b, guard: b >= 30 ? 200 : b >= 20 ? 150 : b >= 10 ? 125 : 100,
    gold: 60 + (b >= 30 ? 50 : b >= 20 ? 30 : b >= 10 ? 15 : 0), towers: b >= 30 ? 2 : b >= 20 ? 1 : 0, barracks: b >= 30 ? 1 : b >= 20 ? 0 : -1,
  };
}

const power = FORMULAS.final!;
const DAYS = [1, 3, 7, 14, 30, 60, 90];
const at = DAYS.map(() => [] as number[]), won = DAYS.map(() => [0, 0]);
const rng = new Prng(7), roll = (): number => rng.int(1_000_000) / 1_000_000;
const strength = Array.from({ length: 91 }, (_, d) => power(grown(d)) / 1000);
for (let run = 0; run < 1500; run++) {
  let rank = 0, points = 0, streak = 0;
  for (let day = 1; day <= 90; day++) {
    const slot = DAYS.findIndex((d) => d >= day);
    for (let g = 0; g < GAMES; g++) {
      const big = Math.floor(rank / 3), last = rank < 15 && rank % 3 === 2 && points >= 100;
      const rival = BASE[last ? rank + 1 : rank]! * (0.95 + 0.1 * roll());
      const win = roll() < 1 / (1 + Math.exp(-EDGE) * (rival / strength[day]!) ** K);
      won[slot]![0]! += +win;
      won[slot]![1]!++;
      streak = win ? streak + 1 : 0;
      if (last) {
        if (win) [rank, points] = [rank + 1, 0];
        else points = 80;
        continue;
      }
      points += win ? 15 + (streak >= 5 ? 10 : streak >= 3 ? 5 : 0) : -(big < 2 ? 6 : big < 4 ? 10 : 15);
      if (rank === 15) points = Math.max(0, points);
      else if (points >= 100) {
        if (rank % 3 === 2) points = 100;
        else [rank, points] = [rank + 1, points - 100];
      } else if (points < 0) {
        if (rank % 3) [rank, points] = [rank - 1, points + 100];
        else points = 0;
      }
    }
    const i = DAYS.indexOf(day);
    if (i >= 0) at[i]!.push(rank);
  }
}
const say = (r: number): string => `${BIG_TIERS[Math.floor(r / 3)]} ${r === 15 ? '' : 'III II I'.split(' ')[r % 3]}`.trim();
console.log(`k ${K}, level +${100 * LEVEL}%, barracks +${100 * HP}%, edge ${EDGE}, ${GAMES} a day; tiers ${BASE.map((b) => b.toFixed(2)).join(' ')}; full levels ${(power(grown(200)) / 1000).toFixed(2)}`);
DAYS.forEach((d, i) => {
  const s = at[i]!.sort((a, b) => a - b), q = (p: number): string => say(s[Math.floor(p * s.length)]!);
  console.log(`day ${String(d).padStart(2)}  power ${strength[d]!.toFixed(2)}  ${q(0.1).padEnd(12)} ${q(0.5).padEnd(12)} ${q(0.9).padEnd(12)}  won ${((100 * won[i]![0]!) / won[i]![1]!).toFixed(0)}%`);
});
